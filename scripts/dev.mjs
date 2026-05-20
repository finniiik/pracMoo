import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npmCmd = isWindows ? "npm.cmd" : "npm";

const jobs = [
  ["SERVER", "server"],
  ["CLIENT", "client"],
];

const children = [];

for (const [name, folder] of jobs) {
  const child = spawn(
    npmCmd,
    ["run", "dev", "--prefix", folder],
    {
      stdio: "inherit",
      shell: isWindows,
      windowsHide: true,
      env: process.env,
    }
  );

  children.push(child);

  child.on("exit", (code) => {
    if (code !== 0) {
      console.log(`[${name}] exited with code ${code}`);
      for (const other of children) {
        if (other !== child && !other.killed) other.kill();
      }
      process.exit(code ?? 1);
    }
  });
}

process.on("SIGINT", () => {
  for (const child of children) child.kill();
  process.exit(0);
});
