export function nissettoneCampaignEnabled(environment:NodeJS.ProcessEnv=process.env){
  return environment.NISSETTONE_CAMPAIGN_ENABLED?.trim().toLowerCase()!=="false";
}
