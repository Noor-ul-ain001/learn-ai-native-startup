// Downloads the weights once (about 0.9 GB) and labels one made-up sentence.
import { loadFilter } from "./model.ts";
const filter = await loadFilter();
const started = performance.now();
console.log(JSON.stringify(await filter("Bilal Example ne kal 500 rupay diye.")), Math.round(performance.now() - started), "ms", Math.round(process.memoryUsage().rss / 1e6), "MB");
