// The blog's views, comments and replies, end to end: this app's
// /api/blog/* behind the marketing site's posts (SITE_ORIGIN set), driven
// over the Chrome DevTools Protocol and the routes themselves.
//
//   signed out  a post shows its counts and the comments with "Sign in to
//               comment" back to them
//   views       one view per visitor per post per day, across reloads
//   name        an account without a usable name is asked for one; saving it
//               (Better Auth's own update) opens the comment box
//   thread      post, reply, reply to a reply (it names whom it answers),
//               edit, delete with replies (the thread keeps "Comment deleted")
//   reports     a second account reports; the third account's report holds
//               the comment, which only its author still sees
//   index       the blog's list shows each post's counts
//
//   BLOG_E2E_BASE_URL=http://localhost:<port> BLOG_E2E_DEV_LOG=<dev.log> \
//     bun run --filter app test:e2e:blog
//
// It WRITES: accounts (@qrdx.test), comments, reports and views. Run it only
// against a dev server on a disposable database (bun run --filter docs
// shots:db up); it refuses any host but localhost. Sign-in codes are read
// from the dev server's log, as the other e2e suites do. Skips (exit 0) when
// no server answers or the server has no blog (SITE_ORIGIN unset).
import { readFileSync, statSync } from "node:fs";
import { launch, serverIsUp, sleep } from "./cdp.mjs";

const BASE = process.env.BLOG_E2E_BASE_URL ?? "http://localhost:3000";
const LOG = process.env.BLOG_E2E_DEV_LOG ?? "";
const SLUG = process.env.BLOG_E2E_POST ?? "how-big-should-a-qr-code-be";
const RUN = Date.now().toString(36);

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
}

async function codeFromLog(email: string, since: number): Promise<string> {
  const pattern = new RegExp(
    `sign-in code for ${email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}: (\\d{6})`,
  );
  for (let i = 0; i < 80; i++) {
    // `since` is a size in bytes, and the log has multi-byte characters.
    const found = readFileSync(LOG)
      .subarray(since)
      .toString("utf8")
      .match(pattern);
    if (found?.[1]) return found[1];
    await sleep(250);
  }
  throw new Error(`No code in the dev log for ${email}`);
}

/** Email-code sign-in through Better Auth's endpoints; the cookie header. */
async function signIn(email: string): Promise<string> {
  const headers = { "content-type": "application/json", origin: BASE };
  const since = statSync(LOG).size;
  const sent = await fetch(`${BASE}/api/auth/email-otp/send-verification-otp`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email, type: "sign-in" }),
  });
  if (sent.status !== 200) throw new Error(`send code ${sent.status}`);
  const otp = await codeFromLog(email, since);
  const signedIn = await fetch(`${BASE}/api/auth/sign-in/email-otp`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email, otp }),
  });
  if (signedIn.status !== 200) throw new Error(`sign in ${signedIn.status}`);
  return signedIn.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

async function call(
  cookie: string | null,
  method: string,
  path: string,
  body?: unknown,
  ua = "Mozilla/5.0 (blog-e2e) Chrome/131",
) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      origin: BASE,
      "user-agent": ua,
      ...(cookie ? { cookie } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status,
    body: await response.json().catch(() => null),
  };
}

const comments = (cookie: string | null) =>
  call(cookie, "GET", `/api/blog/posts/${SLUG}/comments`);

async function main() {
  const host = new URL(BASE).hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error(`Refusing ${BASE}: this suite writes data; localhost only`);
  }
  if (!(await serverIsUp(BASE))) {
    console.log(`SKIP: no server at ${BASE}`);
    return;
  }
  if ((await call(null, "GET", "/api/blog/stats")).status === 404) {
    console.log("SKIP: this server has no blog (SITE_ORIGIN unset)");
    return;
  }
  if (!LOG) throw new Error("Set BLOG_E2E_DEV_LOG to the dev server's log");

  const email = (who: string) => `blog-e2e-${RUN}-${who}@qrdx.test`;
  const jar: Record<string, string> = {};
  for (const who of ["ana", "ben", "cat", "dan", "eve"]) {
    jar[who] = await signIn(email(who));
  }
  // Named accounts (Eve keeps the address's local part: the name prompt).
  const names: Record<string, string> = {
    ana: "Ana",
    ben: "Ben",
    cat: "Cat",
    dan: "Dan",
  };
  for (const [who, name] of Object.entries(names)) {
    await call(jar[who] ?? null, "POST", "/api/auth/update-user", { name });
  }

  // ─── thread ─────────────────────────────────────────────────────────────
  const top = await call(
    jar.ana ?? null,
    "POST",
    `/api/blog/posts/${SLUG}/comments`,
    {
      text: `e2e ${RUN}: how big for a door sign?`,
    },
  );
  check("post a comment", top.status === 201, `status ${top.status}`);
  const reply = await call(
    jar.ben ?? null,
    "POST",
    `/api/blog/posts/${SLUG}/comments`,
    {
      text: `e2e ${RUN}: 4 cm worked for us`,
      replyTo: top.body?.comment?.id,
    },
  );
  check("reply", reply.status === 201, `status ${reply.status}`);
  const nested = await call(
    jar.cat ?? null,
    "POST",
    `/api/blog/posts/${SLUG}/comments`,
    {
      text: `e2e ${RUN}: from how far away?`,
      replyTo: reply.body?.comment?.id,
    },
  );
  check(
    "a reply to a reply names whom it answers",
    nested.status === 201 && nested.body?.comment?.replyingTo === "Ben",
    `replyingTo ${nested.body?.comment?.replyingTo}`,
  );
  const edited = await call(
    jar.ana ?? null,
    "PATCH",
    `/api/blog/comments/${top.body?.comment?.id}`,
    {
      text: `e2e ${RUN}: how big for a door sign, read from the pavement?`,
    },
  );
  check(
    "edit within 15 minutes",
    edited.status === 200 && Boolean(edited.body?.comment?.editedAt),
    `status ${edited.status}`,
  );
  const removed = await call(
    jar.ana ?? null,
    "DELETE",
    `/api/blog/comments/${top.body?.comment?.id}`,
  );
  check(
    "delete one's own comment",
    removed.status === 200,
    `status ${removed.status}`,
  );
  const afterDelete = await comments(null);
  const thread = afterDelete.body?.threads?.find(
    (t: { id: string }) => t.id === top.body?.comment?.id,
  );
  check(
    'the thread keeps "Comment deleted" with its replies',
    thread?.state === "deleted" &&
      thread.body === "" &&
      thread.replies?.length === 2,
    `state ${thread?.state}, replies ${thread?.replies?.length}`,
  );
  check(
    "reads carry no email",
    !JSON.stringify(afterDelete.body).includes("@qrdx.test"),
  );

  // ─── reports ────────────────────────────────────────────────────────────
  const reported = await call(
    jar.cat ?? null,
    "POST",
    `/api/blog/posts/${SLUG}/comments`,
    {
      text: `e2e ${RUN}: is this the right size for bottles?`,
    },
  );
  const reportedId = reported.body?.comment?.id;
  const reportAs = (who: string) =>
    call(jar[who] ?? null, "POST", `/api/blog/comments/${reportedId}/report`, {
      reason: "spam",
    });
  check("a second account reports", (await reportAs("ana")).status === 200);
  check("a repeat report is accepted", (await reportAs("ana")).status === 200);
  await reportAs("ben");
  const shownBefore = (await comments(null)).body?.threads?.some(
    (t: { id: string }) => t.id === reportedId,
  );
  check("two accounts' reports don't hold it", shownBefore === true);
  await reportAs("dan");
  const shownAfter = (await comments(null)).body?.threads?.some(
    (t: { id: string }) => t.id === reportedId,
  );
  const ownView = (await comments(jar.cat ?? null)).body?.threads?.find(
    (t: { id: string }) => t.id === reportedId,
  );
  check("the third account's report holds it", shownAfter === false);
  check(
    "its author still sees it, held",
    ownView?.state === "held",
    `state ${ownView?.state}`,
  );

  // ─── views (API) ────────────────────────────────────────────────────────
  const ua = `Mozilla/5.0 (blog-e2e ${RUN}) Chrome/131`;
  const first = await call(
    null,
    "POST",
    `/api/blog/posts/${SLUG}/view`,
    undefined,
    ua,
  );
  const again = await call(
    null,
    "POST",
    `/api/blog/posts/${SLUG}/view`,
    undefined,
    ua,
  );
  check(
    "one view per visitor per day",
    first.body?.counted === true &&
      again.body?.counted === false &&
      again.body?.views === first.body?.views,
    `counted ${first.body?.counted}/${again.body?.counted}`,
  );
  const bot = await call(
    null,
    "POST",
    `/api/blog/posts/${SLUG}/view`,
    undefined,
    "Googlebot/2.1 (+http://www.google.com/bot.html)",
  );
  check("a bot isn't counted", bot.body?.counted === false);

  // ─── in Chrome ──────────────────────────────────────────────────────────
  const page = await launch({ width: 1440, height: 900 });
  try {
    const postUrl = `${BASE}/blog/${SLUG}`;
    const loadComments = async () => {
      await page.goto(postUrl, { wait: 1500 });
      await page.evaluate(
        `() => { document.getElementById("comments").scrollIntoView(); return true; }`,
      );
      await page.waitFor(
        `() => !document.querySelector("#comments [aria-busy]")`,
        { timeout: 60_000 },
      );
    };

    await loadComments();
    const counts = await page.waitFor(
      `() => document.querySelector(".c3-postph .c3-cnt[data-ready]")?.textContent`,
      { timeout: 30_000 },
    );
    check(
      "signed out: the post shows its counts",
      /\d[\d,]* views?/.test(String(counts)),
      String(counts),
    );
    const signIn = await page.evaluate(
      `() => [...document.querySelectorAll("#comments a")].find((a) => a.textContent.includes("Sign in to comment"))?.getAttribute("href")`,
    );
    check(
      "signed out: Sign in to comment, back to the comments",
      String(signIn).includes(encodeURIComponent(`/blog/${SLUG}#comments`)),
      String(signIn),
    );
    await loadComments();
    const reloaded = await page.waitFor(
      `() => document.querySelector(".c3-postph .c3-cnt[data-ready]")?.textContent`,
      { timeout: 30_000 },
    );
    const viewsAfter = Number(
      String(reloaded)
        .replace(/,/g, "")
        .match(/(\d+) views?/)?.[1],
    );
    const viewsFirst = Number(
      String(counts)
        .replace(/,/g, "")
        .match(/(\d+) views?/)?.[1],
    );
    check(
      "a reload isn't another view",
      Number.isFinite(viewsFirst) && viewsAfter === viewsFirst,
      `${viewsFirst} then ${viewsAfter}`,
    );

    // The name prompt: Eve's account is named after her address.
    for (const pair of (jar.eve ?? "").split("; ")) {
      const at = pair.indexOf("=");
      await page.cdp.send("Network.setCookie", {
        name: pair.slice(0, at),
        value: pair.slice(at + 1),
        domain: new URL(BASE).hostname,
        path: "/",
        httpOnly: true,
      });
    }
    await loadComments();
    const asked = await page.evaluate(
      `() => document.querySelector("#comments").textContent.includes("Add your name first")`,
    );
    check("an account without a usable name is asked for one", asked === true);
    await page.evaluate(`() => {
      const input = document.querySelector("#comments .c3-cm-name input");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "Eve Park");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.form.requestSubmit();
      return true;
    }`);
    const boxed = await page
      .waitFor(
        `() => document.querySelector("#comments .c3-cm-as")?.textContent`,
        { timeout: 30_000 },
      )
      .catch(() => null);
    check(
      "saving the name opens the comment box",
      boxed === "Commenting as Eve",
      String(boxed),
    );

    // The index.
    await page.cdp.send("Network.clearBrowserCookies");
    await page.goto(`${BASE}/blog`, { wait: 2000 });
    const listed = await page
      .waitFor(
        `() => { const card = [...document.querySelectorAll("a")].find((a) => a.getAttribute("href") === "/blog/${SLUG}" && a.querySelector(".c3-cnt[data-ready]")); return card?.querySelector(".c3-cnt")?.textContent; }`,
        { timeout: 30_000 },
      )
      .catch(() => null);
    check(
      "the index shows the post's counts",
      /views?.*comments?/.test(String(listed)),
      String(listed),
    );
  } finally {
    await page.close();
  }

  console.log(
    failed ? `\n${failed} check(s) failed` : "\nAll blog checks passed",
  );
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
