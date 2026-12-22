// MCP tools that are built and tested but not listed yet.
//
// check_code_health (issue #1191) waits while the ChatGPT plugin listing is
// in review: changing the tool list during a review needed a cancel and a
// resubmit before. Set this to true to list it (./codes.ts registers it and
// ./auth.ts counts it as a sign-in tool); its handler is tested either way
// (tests/api/mcp-code-health.test.ts).
export const CHECK_CODE_HEALTH_LISTED = false;
