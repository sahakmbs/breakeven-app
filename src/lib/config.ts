// Which optional integrations are switched on. Everything works without them,
// just with simpler (rules-based / template / dry-run) behavior.
export const features = {
  get ai() {
    return Boolean(process.env.AI_API_KEY);
  },
  get search() {
    return Boolean(process.env.TAVILY_API_KEY || process.env.BRAVE_SEARCH_API_KEY);
  },
  get email() {
    return Boolean(process.env.AUTH_RESEND_KEY);
  },
  get outreachDryRun() {
    return !process.env.AUTH_RESEND_KEY || process.env.OUTREACH_DRY_RUN === "true";
  },
  /**
   * True when neither AI nor web search keys are set. Then the external agent
   * (see docs/AGENT_API.md) does the brand research through /api/agent/*.
   */
  get agentMode() {
    return !this.ai && !this.search;
  },
  get inbound() {
    return Boolean(process.env.INBOUND_REPLY_ADDRESS);
  },
};

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export const emailFrom = () => process.env.EMAIL_FROM || "Breakeven Events <onboarding@resend.dev>";
