import { spawnSync } from "node:child_process";
const result=spawnSync(process.platform==="win32"?"npm.cmd":"npm",["run","build","-w","@venison/web"],{stdio:"inherit",env:{...process.env,APP_MODE:"demo",STORE_DATABASE:"",DATA_FILE:"",NODE_ENV:"production"},shell:process.platform==="win32"});
process.exit(result.status??1);
