/** The Voice Agent behind "Talk about this page", or null until all three IDs are set. */
export function talkAgent() {
  const org = process.env.SARVAM_VOICE_ORG_ID?.trim();
  const workspace = process.env.SARVAM_VOICE_WORKSPACE_ID?.trim();
  const app = process.env.SARVAM_VOICE_APP_ID?.trim();
  return org && workspace && app ? { org, workspace, app } : null;
}
