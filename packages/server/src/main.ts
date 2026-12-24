import { userInfo } from "node:os";
import { startBoard } from "./board.ts";

const directory = process.env.KARIGAR_BOARD_DIRECTORY ?? process.cwd();
const actor = process.env.KARIGAR_BOARD_ACTOR ?? userInfo().username;

await startBoard({ directory, actor });
