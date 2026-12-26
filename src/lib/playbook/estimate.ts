// Rough size of a generation run, shown before it starts. The real token count is reported after each run.
export const BATCH_SIZE_UI = 8;
const TOKENS_PER_CALL = 5000; // about 2,200 in + 2,800 out, with room for a repair pass
export const estimateRun = (missing: number) => {
  const batches = Math.ceil(Math.max(missing, 0) / BATCH_SIZE_UI);
  return { batches, tokens: batches * TOKENS_PER_CALL };
};
