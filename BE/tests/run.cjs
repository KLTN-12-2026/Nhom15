const { spawnSync } = require('node:child_process');
const path = require('node:path');
for (const name of ['auth.integration.cjs', 'portal.integration.cjs', 'care.integration.cjs', 'billing.integration.cjs', 'ai.integration.cjs', 'operations.integration.cjs']) {
  console.log(`\nKiểm tra: ${name}`);
  const result = spawnSync(process.execPath, [path.join(__dirname, name)], { stdio: 'inherit', env: { ...process.env, NODE_ENV: 'test' } });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
console.log('\nCác bộ kiểm tra đã hoàn tất. Không kết nối database thật.');
