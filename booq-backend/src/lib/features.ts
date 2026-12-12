/**
 * booq is a project manager for now. The video generation features (scripts, storyboards, renders, pictures, the pipeline)
 * stay in the code but are off until BOOQ_GENERATE=1 is set on the server.
 */
export const generateOn = () => process.env.BOOQ_GENERATE === "1";
