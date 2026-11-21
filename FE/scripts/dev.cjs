// Cho phep npm run dev va cac tham so host/port cua cong cu preview.
const args = process.argv.slice(2);
for (const [flag, variable] of [['--port', 'PORT'], ['--host', 'HOST']]) {
  const index = args.indexOf(flag);
  if (index >= 0 && args[index + 1]) process.env[variable] = args[index + 1];
}
if (args.includes('--port')) process.env.BROWSER = 'none';
require('react-scripts/scripts/start');
