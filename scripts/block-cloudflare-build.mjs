// Stops Cloudflare Workers Builds from building (and so deploying) this site.
// Workers Builds sets WORKERS_CI=1 in its build environment; local builds and
// the GitHub Pages workflow don't, so they are unaffected.
if (process.env.WORKERS_CI) {
  console.error(
    `Cloudflare publishing is disabled on branch "${process.env.WORKERS_CI_BRANCH ?? "unknown"}". Failing the build so nothing is deployed.`,
  );
  process.exit(1);
}
