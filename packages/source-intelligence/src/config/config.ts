export const config = {
  port: parseInt(process.env.PORT || '8001', 10),
  host: process.env.HOST || '0.0.0.0',
  sourceRepositoryRoot: process.env.SOURCE_REPOSITORY_ROOT || '/tmp/repos',
  env: process.env.NODE_ENV || 'development'
};
