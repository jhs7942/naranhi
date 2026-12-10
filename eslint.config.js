// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // supabase/functions는 앱이 아니라 서버(Deno)에서 도는 코드라 앱 규칙으로 검사하지 않는다
    ignores: ['dist/*', 'supabase/functions/*'],
  },
]);
