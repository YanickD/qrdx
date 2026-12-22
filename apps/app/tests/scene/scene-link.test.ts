// The /qr-scenes page's link rules (lib/scene-link.ts): which links a scene
// takes, and the share link's hash, which carries the link so it never
// reaches a server.
import { describe, expect, it } from "vitest";
import {
  BACKDROP_IDS,
  COMBINATION_COUNT,
  defaultChoice,
  generatedChoice,
  HERO_CHOICES,
  HERO_IDS,
  hasOwnWeather,
  ISLAND_HEROES,
  isIslandHero,
  isPlainHero,
  LIGHT_IDS,
  PLAIN_HEROES,
  SKY_IDS,
} from "@/components/scene/catalog";
import { SCENES } from "@/components/scene/scenes";
import {
  DEFAULT_SCENE,
  decodeSceneHash,
  decodeSceneQuery,
  encodeSceneHash,
  encodeSceneQuery,
  isSceneId,
  parseSceneLink,
  SCENE_IDS,
  SCENE_LINK_MAX,
} from "@/lib/scene-link";

/** An https link of exactly `length` characters. */
const linkOf = (length: number) => {
  const head = "https://example.com/";
  return head + "a".repeat(length - head.length);
};

describe("parseSceneLink", () => {
  it("takes http and https links exactly as typed", () => {
    for (const link of [
      "https://qrdx.dev",
      "http://example.com/menu?table=4#top",
      "https://example.com:8443/path",
      "http://localhost:3000/a",
      "https://user@example.com/x",
      "https://[::1]:8080/",
      "https://example.com/a%20b?q=1&r=two",
      "https://example.com/UpperCase/Path",
    ]) {
      expect(parseSceneLink(link), link).toEqual({ ok: true, link });
    }
  });

  it("trims the whitespace around a link and nothing else", () => {
    expect(parseSceneLink("  https://qrdx.dev/a  ")).toEqual({
      ok: true,
      link: "https://qrdx.dev/a",
    });
    expect(parseSceneLink("\n\thttps://qrdx.dev\r\n")).toEqual({
      ok: true,
      link: "https://qrdx.dev",
    });
  });

  it("keeps an uppercase scheme as typed", () => {
    expect(parseSceneLink("HTTPS://EXAMPLE.COM/Menu")).toEqual({
      ok: true,
      link: "HTTPS://EXAMPLE.COM/Menu",
    });
    expect(parseSceneLink("Http://example.com")).toEqual({
      ok: true,
      link: "Http://example.com",
    });
  });

  it("keeps unicode as typed, never punycoded or escaped", () => {
    for (const link of [
      "https://bücher.example/straße",
      "https://example.com/日本語",
      "https://example.com/🎁",
    ]) {
      expect(parseSceneLink(link), link).toEqual({ ok: true, link });
    }
  });

  it("refuses nothing at all as empty", () => {
    for (const input of ["", " ", "\n\t "]) {
      expect(parseSceneLink(input), JSON.stringify(input)).toEqual({
        ok: false,
        reason: "empty",
      });
    }
  });

  it("refuses words, paths and addresses that aren't written out as links", () => {
    for (const input of [
      "hello",
      "qrdx.dev",
      "www.example.com/menu",
      "/relative/path",
      "../up",
      "?q=1",
      "#hash",
      "https://",
      "https://exa mple.com",
      "https://example.com/a b",
      "https:example.com",
      "https:/example.com",
      "https:///example.com",
    ]) {
      expect(parseSceneLink(input), input).toEqual({
        ok: false,
        reason: "not-a-link",
      });
    }
  });

  it("refuses every scheme but http and https", () => {
    for (const input of [
      "javascript:alert(1)",
      "JAVASCRIPT:alert(1)",
      "data:text/html,<p>hi</p>",
      "mailto:someone@example.com",
      "ftp://example.com/file",
      "file:///etc/passwd",
      "tel:+15550100",
      "ws://example.com",
      "localhost:3000",
    ]) {
      expect(parseSceneLink(input), input).toEqual({
        ok: false,
        reason: "not-http",
      });
    }
  });

  it(`takes ${SCENE_LINK_MAX} characters and refuses one more`, () => {
    expect(SCENE_LINK_MAX).toBe(300);
    const longest = linkOf(SCENE_LINK_MAX);
    expect(longest).toHaveLength(300);
    expect(parseSceneLink(longest)).toEqual({ ok: true, link: longest });
    expect(parseSceneLink(linkOf(SCENE_LINK_MAX + 1))).toEqual({
      ok: false,
      reason: "too-long",
    });
    // The whitespace trimmed off doesn't count.
    expect(parseSceneLink(`  ${longest}  `)).toEqual({
      ok: true,
      link: longest,
    });
  });

  it("counts characters, so an emoji is one", () => {
    const head = "https://example.com/";
    const emoji = head + "🎁".repeat(SCENE_LINK_MAX - head.length);
    expect(Array.from(emoji)).toHaveLength(300);
    expect(parseSceneLink(emoji).ok).toBe(true);
    expect(parseSceneLink(`${emoji}🎁`)).toEqual({
      ok: false,
      reason: "too-long",
    });
  });
});

describe("the scenes' ids", () => {
  it("are the hero scenes, in the picker's order", () => {
    expect([...SCENE_IDS]).toEqual(Object.keys(SCENES));
    expect([...SCENE_IDS]).toEqual([
      "seasons",
      "flowers",
      "village",
      "cake",
      "lighthouse",
      "samosa",
      "pizza",
      "diwali",
      "bengaluru",
      "backwaters",
      "bonsai",
      "biryani",
      "dosa",
      "chai",
      "burger",
      "ramen",
      "sweets",
      "holi",
      "eid",
      "pongal",
      "onam",
      "lunar",
      "halloween",
      "wedding",
      "balloons",
      "monsoon",
      "beach",
      "sunflower",
      "lotus",
      "cactus",
      "banyan",
      "rajasthan",
      "kashmir",
      "goa",
      "gujarat",
      "tamil-nadu",
      "punjab",
      "sikkim-tea",
      "himachal",
      "delhi",
      "west-bengal",
      "mumbai",
      "jaipur",
      "paris",
      "new-york",
      "tokyo",
      "london",
      "carousel",
      "hot-air-balloons",
      "castle",
      "rocket",
      "treasure-island",
    ]);
    // The page opens on the seasons' tree
    expect(DEFAULT_SCENE).toBe("seasons");
    expect(isSceneId(DEFAULT_SCENE)).toBe(true);
    for (const id of SCENE_IDS) expect(SCENES[id].id).toBe(id);
  });

  it("refuse anything else", () => {
    // The first round's scenes are gone; their share links open the village.
    // So are the pixel tree, maple and blossom, which seasons covers
    for (const value of [
      "",
      "rooftops",
      "tree",
      "maple",
      "blossom",
      "Village",
      "toString",
      null,
      1,
    ]) {
      expect(isSceneId(value), String(value)).toBe(false);
    }
  });
});

describe("the share link's hash", () => {
  it("carries the link alone, escaped", () => {
    expect(encodeSceneHash({ link: "https://qrdx.dev/a?b=1&c=2" })).toBe(
      "#link=https%3A%2F%2Fqrdx.dev%2Fa%3Fb%3D1%26c%3D2",
    );
    expect(encodeSceneHash({})).toBe("");
  });

  it("comes back as it went in", () => {
    for (const link of [
      "https://qrdx.dev",
      "http://example.com/menu?table=4&lang=en#top",
      "HTTPS://EXAMPLE.COM/a+b%20c",
      "https://bücher.example/straße?q=🎁",
      linkOf(SCENE_LINK_MAX),
    ]) {
      const hash = encodeSceneHash({ link });
      expect(decodeSceneHash(hash), hash).toEqual({ link });
      expect(decodeSceneHash(hash.slice(1))).toEqual({ link });
    }
  });

  it("still reads a scene from an older share link's hash", () => {
    expect(decodeSceneHash("#scene=cake&link=https%3A%2F%2Fqrdx.dev")).toEqual({
      scene: "cake",
      link: "https://qrdx.dev",
    });
    expect(
      decodeSceneHash("#scene=rooftops&link=https%3A%2F%2Fqrdx.dev"),
    ).toEqual({
      link: "https://qrdx.dev",
    });
  });

  it("reads nothing from an empty or foreign hash", () => {
    for (const hash of ["", "#", "#top", "#a=1&b=2", "#link=&scene="]) {
      expect(decodeSceneHash(hash), hash).toEqual({});
    }
  });

  it("drops a link that a scene wouldn't take", () => {
    for (const link of [
      "javascript:alert(1)",
      "data:text/html,hi",
      "mailto:a@example.com",
      "qrdx.dev",
      "/relative",
      linkOf(SCENE_LINK_MAX + 1),
    ]) {
      expect(
        decodeSceneHash(`#${new URLSearchParams({ link })}`),
        link,
      ).toEqual({});
    }
  });

  it("trims a link written into the hash by hand", () => {
    expect(decodeSceneHash("#link=%20https%3A%2F%2Fqrdx.dev%20")).toEqual({
      link: "https://qrdx.dev",
    });
  });
});

describe("the combination in the query", () => {
  it("is readable and comes back as it went in, for every combination", () => {
    let count = 0;
    for (const scene of HERO_IDS) {
      for (const colour of HERO_CHOICES[scene].colours) {
        for (const frame of HERO_CHOICES[scene].frames) {
          // A plain hero offers no light or sky: only its own; so does one
          // that brings its own weather
          const plain = isPlainHero(scene) || hasOwnWeather(scene);
          const lights = plain
            ? [HERO_CHOICES[scene].defaults.light]
            : LIGHT_IDS;
          // A sky island offers the light but no sky
          const skies =
            plain || isIslandHero(scene)
              ? [HERO_CHOICES[scene].defaults.sky]
              : SKY_IDS;
          for (const light of lights) {
            for (const sky of skies) {
              for (const backdrop of BACKDROP_IDS) {
                const choice = { scene, colour, frame, light, sky, backdrop };
                const query = encodeSceneQuery(choice);
                expect(decodeSceneQuery(query)).toEqual(choice);
                count++;
              }
            }
          }
        }
      }
    }
    expect(count).toBe(COMBINATION_COUNT);
    expect(
      encodeSceneQuery({
        scene: "cake",
        colour: "berry",
        light: "night",
        frame: "fine",
        sky: "petals",
        backdrop: "night",
      }),
    ).toBe(
      "?scene=cake&colour=berry&light=night&frame=fine&sky=petals&backdrop=night",
    );
  });

  it("falls back to the defaults, value by value", () => {
    expect(decodeSceneQuery("")).toEqual(defaultChoice());
    expect(
      decodeSceneQuery(
        "?scene=cake&colour=moss&light=dusk&frame=wall&sky=hail",
      ),
    ).toEqual(defaultChoice("cake"));
    expect(decodeSceneQuery("scene=rooftops&light=night")).toEqual({
      ...defaultChoice(),
      light: "night",
      // An older link has no backdrop: the one its light suggests
      backdrop: "night",
    });
    expect(
      decodeSceneQuery("?scene=cake&light=night&backdrop=sage").backdrop,
    ).toBe("sage");
  });

  it("counts its combinations from the lists", () => {
    const plain = HERO_IDS.filter(isPlainHero).length;
    expect(plain).toBe(PLAIN_HEROES.length);
    // The leafy scenes bring their own light and air
    const weather = HERO_IDS.filter(hasOwnWeather);
    expect(weather).toEqual([
      "seasons",
      "flowers",
      "village",
      "cake",
      "lighthouse",
      "samosa",
      "backwaters",
      "bonsai",
      "biryani",
      "dosa",
      "chai",
      "burger",
      "ramen",
      "sweets",
      "holi",
      "eid",
      "pongal",
      "onam",
      "lunar",
      "halloween",
      "wedding",
      "balloons",
      "monsoon",
      "beach",
      "sunflower",
      "lotus",
      "cactus",
      "banyan",
      "rajasthan",
      "kashmir",
      "goa",
      "gujarat",
      "tamil-nadu",
      "punjab",
      "sikkim-tea",
      "himachal",
      "west-bengal",
      "carousel",
      "hot-air-balloons",
      "rocket",
      "treasure-island",
    ]);
    // The sky islands offer the light, and no sky
    const islands = HERO_IDS.filter(isIslandHero);
    expect(islands).toEqual(["pizza", "diwali", "castle"]);
    expect(islands.length).toBe(ISLAND_HEROES.length);
    // Their own looks: 4 seasons, 3 each for the rest
    const choices = weather.map((id) => HERO_CHOICES[id].colours.length);
    expect(choices).toEqual([4, ...new Array(40).fill(3)]);
    // Every other scene: 6 palettes, 3 frames, 3 lights, 5 skies, 6 backdrops.
    // A plain one: 6 palettes, 1 frame, 6 backdrops.
    // One in the organic look brings its own weather and offers its own
    // looks, 1 frame and 6 backdrops.
    // An island: its 3 looks, 1 frame, 3 lights and 6 backdrops.
    expect(COMBINATION_COUNT).toBe(
      (HERO_IDS.length - plain - weather.length - islands.length) *
        6 *
        3 *
        3 *
        5 *
        6 +
        plain * 6 * 6 +
        (40 * 3 + 4) * 6 +
        islands.length * 3 * 3 * 6,
    );
  });
});

describe("a generated scene in the query", () => {
  const id = "a1B2c3D4e5F6";

  it("names it by id, safety level, palette and backdrop, and nothing else", () => {
    const choice = generatedChoice(id, {
      backdrop: "sage",
      colour: "p2",
      safety: 3,
    });
    const query = encodeSceneQuery(choice);
    expect(query).toBe(`?gen=${id}&s=3&colour=p2&backdrop=sage`);
    expect(query).not.toMatch(/scene=|light=|frame=|sky=/);
    expect(decodeSceneQuery(query)).toEqual(choice);
  });

  it("comes back as it went in, for every level, palette and backdrop", () => {
    for (const safety of [0, 1, 2, 3] as const) {
      for (const colour of ["p0", "p1", "p2"]) {
        for (const backdrop of BACKDROP_IDS) {
          const choice = generatedChoice(id, { backdrop, colour, safety });
          expect(decodeSceneQuery(encodeSceneQuery(choice))).toEqual(choice);
        }
      }
    }
  });

  it("falls back value by value: level 0, the first palette, the default backdrop", () => {
    const plain = generatedChoice(id);
    expect(decodeSceneQuery(`?gen=${id}`)).toEqual(plain);
    expect(plain).toMatchObject({ colour: "p0", gen: id, safety: 0 });
    expect(decodeSceneQuery(`?gen=${id}&s=4&colour=p3&backdrop=moon`)).toEqual(
      plain,
    );
    expect(decodeSceneQuery(`?gen=${id}&s=-1`).safety).toBe(0);
    expect(decodeSceneQuery(`?gen=${id}&s=1.5`).safety).toBe(0);
    expect(decodeSceneQuery(`?gen=${id}&colour=berry`).colour).toBe("p0");
  });

  it("reads gen only when it is a public id; otherwise the link decodes as before", () => {
    for (const bad of [
      "",
      "a1B2c3D4e5F",
      "a1B2c3D4e5F6a",
      "a1B2c3D4e5F-",
      "../../etc/pas",
      "a1B2c3D4e5F%",
    ]) {
      const query = `?gen=${encodeURIComponent(bad)}&s=2&scene=cake&colour=berry`;
      const decoded = decodeSceneQuery(query);
      expect(decoded.gen).toBeUndefined();
      expect(decoded.safety).toBeUndefined();
      expect(decoded).toEqual(decodeSceneQuery("?scene=cake&colour=berry"));
    }
  });

  it("wins over a built-in scene named next to it", () => {
    const decoded = decodeSceneQuery(`?scene=cake&gen=${id}&light=night`);
    expect(decoded.gen).toBe(id);
    expect(decoded.light).toBe(generatedChoice(id).light);
  });

  it("leaves a built-in scene's link exactly as it was", () => {
    const choice = defaultChoice("cake");
    expect(encodeSceneQuery(choice)).not.toContain("gen=");
    expect(encodeSceneQuery(choice)).not.toContain("s=");
    expect(decodeSceneQuery(encodeSceneQuery(choice))).toEqual(choice);
    expect(decodeSceneQuery(encodeSceneQuery(choice)).gen).toBeUndefined();
  });
});

describe("the editor's option names", () => {
  it("have an English message for every scene, colour, frame, light and sky", async () => {
    const { default: messages } = await import("@/messages/en.json");
    const editor = messages.qrScenes.editor as unknown as Record<
      string,
      Record<string, unknown>
    >;
    const scenes = messages.qrScenes.scenes as unknown as Record<
      string,
      unknown
    >;
    const missing: string[] = [];
    for (const scene of HERO_IDS) {
      if (!scenes[scene]) missing.push(`scenes.${scene}`);
      const { colours, frames } = HERO_CHOICES[scene];
      for (const id of colours) {
        if (!(editor.colours[scene] as Record<string, string>)?.[id])
          missing.push(`colours.${scene}.${id}`);
      }
      for (const id of frames) {
        if (!(editor.frames[scene] as Record<string, string>)?.[id])
          missing.push(`frames.${scene}.${id}`);
      }
    }
    for (const id of LIGHT_IDS) {
      if (!editor.lights[id]) missing.push(`lights.${id}`);
    }
    for (const id of SKY_IDS) {
      if (!editor.skies[id]) missing.push(`skies.${id}`);
    }
    for (const id of BACKDROP_IDS) {
      if (!editor.backdrops[id]) missing.push(`backdrops.${id}`);
    }
    expect(missing).toEqual([]);
  });
});
