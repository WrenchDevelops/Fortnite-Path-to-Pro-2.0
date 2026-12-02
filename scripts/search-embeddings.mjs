import path from 'node:path';
import { env, pipeline } from '@huggingface/transformers';

// Only bundled model assets are used. No runtime model downloads are allowed.
env.allowRemoteModels = false;
env.localModelPath = path.join(process.cwd(), 'models');
let loading;
async function model() {
  if (!loading) loading = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8', device: 'cpu' }).catch(error => { loading = undefined; throw error; });
  return loading;
}
export async function embed(texts) {
  if (!texts.length) return [];
  const output = await (await model())(texts, { pooling: 'mean', normalize: true });
  if (output.dims[0] !== texts.length || output.dims[1] !== 384) throw new Error('Unexpected embedding dimensions');
  return texts.map((_, i) => Array.from(output.data.slice(i * 384, (i + 1) * 384)));
}
