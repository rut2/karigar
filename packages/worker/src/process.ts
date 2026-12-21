import { ownershipPath } from "./index.ts";

const root = process.argv[2] ?? "/work";
const requested = process.argv[3] ?? "src/app.ts";
process.stdout.write(JSON.stringify(ownershipPath(root, requested)));
