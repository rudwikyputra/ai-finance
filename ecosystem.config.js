module.exports = {
  apps: [
    {
      name: 'ai-finance-backend',
      cwd: '/opt/app/ai-finance/backend',
      script: 'src/index.js',
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      watch: false,
      max_memory_restart: '500M',
      error_file: '/opt/app/ai-finance/logs/backend-error.log',
      out_file: '/opt/app/ai-finance/logs/backend-out.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'ai-finance-frontend',
      cwd: '/opt/app/ai-finance/frontend',
      script: 'node_modules/.bin/next',
      args: 'start -p 3000',
      interpreter: 'node',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      watch: false,
      max_memory_restart: '500M',
      error_file: '/opt/app/ai-finance/logs/frontend-error.log',
      out_file: '/opt/app/ai-finance/logs/frontend-out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
