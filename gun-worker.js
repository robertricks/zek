// Transfer each take as soon as it is ready. Give every sound a turn before
// making variations so a direct chapter jump has a usable kit quickly.
import { renderTake } from './takes.js';

self.onmessage = ({ data: { want, sampleRate } }) => {
  const rounds = Math.max(...want.map(([, count]) => count));
  for (let i = 0; i < rounds; i++) {
    for (const [name, count] of want) if (i < count) {
      const take = renderTake(name, i, sampleRate);
      self.postMessage(take, take.channels.map(c => c.buffer));
    }
  }
  self.close();
};
