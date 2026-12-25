import { buildCloud } from './cloud.js';
onmessage = ({ data }) => {
  for (const part of buildCloud(data, () => data.masks)) if (part) postMessage(part, Object.values(part).map((a) => a.buffer));
  close();
};
