import "server-only";

import { exec } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);

const ENABLED = process.env.ADMIN_GIT_AUTOCOMMIT === "true";

const SAFE_PATHS = ["content", "public/uploads"];

/**
 * If `ADMIN_GIT_AUTOCOMMIT=true`, stage `content/` + `public/uploads/` and
 * create a commit with the supplied message. Errors are swallowed and logged
 * — a failed commit must NEVER fail the user-facing admin write.
 *
 * Pre-conditions:
 *   - the project must be inside a git working tree
 *   - git config user.name / user.email must be set on the host
 */
export async function adminAutoCommit(message: string): Promise<void> {
  if (!ENABLED) return;

  try {
    // Stage only known content paths so we never accidentally commit secrets.
    await execAsync(`git add -- ${SAFE_PATHS.map((p) => JSON.stringify(p)).join(" ")}`, {
      cwd: process.cwd(),
    });

    // git diff --cached --quiet → exit 1 if there are staged changes
    let hasChanges = false;
    try {
      await execAsync("git diff --cached --quiet", { cwd: process.cwd() });
    } catch {
      hasChanges = true;
    }

    if (!hasChanges) return;

    const safeMessage = message.replace(/"/g, "'").slice(0, 200);
    await execAsync(`git commit -m "${safeMessage}"`, { cwd: process.cwd() });
  } catch (err) {
    console.warn(
      "[admin-git] auto-commit failed (ignored):",
      (err as Error).message?.split("\n")[0],
    );
  }
}
