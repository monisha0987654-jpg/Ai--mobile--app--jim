import { register } from 'node:module';

const hookSource = `
export async function load(url, context, nextLoad) {
  if (/\\.(jpg|jpeg|png|webp|gif|svg|css)(\\?.*)?$/i.test(url)) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default ' + JSON.stringify(url) + ';',
    };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(hookSource).toString('base64')}`, import.meta.url);
