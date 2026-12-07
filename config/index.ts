import fs from 'node:fs';
import path from 'node:path';

import tailwindcss from '@tailwindcss/postcss';
import { UnifiedViteWeappTailwindcssPlugin } from 'weapp-tailwindcss/vite';
import { defineConfig, type UserConfigExport } from '@tarojs/cli';
import type { PluginItem } from '@tarojs/taro/types/compile/config/project';
import dotenv from 'dotenv';
import devConfig from './dev';
import prodConfig from './prod';
import pkg from '../package.json';
import { meooSupabaseUrlPlugin } from './vite-plugins/meoo-supabase-url';

const useLegacySupabaseUrlPlugin = (() => {
  try {
    const marker = JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, '../.meoo-template-version.json'),
        'utf8',
      ),
    );
    return Number(marker?.cloudClientVersion) < 2;
  } catch {
    // 历史项目没有版本标记，继续使用编译期 URL 切换插件。
    return true;
  }
})();

const cloudEnvFile =
  process.env.TARO_ENV === 'weapp' ? '.env.miniprogram' : '.env';
dotenv.config({
  path: path.resolve(__dirname, '..', cloudEnvFile),
  override: true,
});

// https://taro-docs.jd.com/docs/next/config#defineconfig-辅助函数
export default defineConfig<'vite'>(async (merge, _env) => {
  const outputRootMap: Record<string, string> = {
    weapp: 'dist',
    h5: 'dist-web',
  };
  const defaultOutputRoot = outputRootMap[process.env.TARO_ENV || ''] || 'dist';
  const outputRoot = process.env.OUTPUT_ROOT?.trim() || defaultOutputRoot;
  const isH5 = process.env.TARO_ENV === 'h5';

  const buildMiniCIPluginConfig = () => {
    const hasWeappConfig = !!process.env.TARO_APP_WEAPP_APPID;
    if (!hasWeappConfig) {
      return [];
    }
    const miniCIConfig: Record<string, any> = {
      version: pkg.version,
      desc: pkg.description,
    };
    if (hasWeappConfig) {
      miniCIConfig.weapp = {
        appid: process.env.TARO_APP_WEAPP_APPID,
        privateKeyPath: '',
      };
    }
    return [['@tarojs/plugin-mini-ci', miniCIConfig]] as PluginItem[];
  };

  const baseConfig: UserConfigExport<'vite'> = {
    projectName: 'dsa-visual-lab',
    alias: {
      '@': path.resolve(__dirname, '..', 'src'),
      '@supabase/supabase-js': isH5
      ? '@supabase/supabase-js'
      : 'supabase-wechat-js',
    },
    designWidth: 750,
    deviceRatio: {
      640: 2.34 / 2,
      750: 1,
      375: 2,
      828: 1.81 / 2,
    },
    sourceRoot: 'src',
    outputRoot,
    plugins: ['@tarojs/plugin-generator', ...buildMiniCIPluginConfig()],
    defineConstants: {
      TARO_ENV: JSON.stringify(process.env.TARO_ENV),
      MEOO_URL_ID: JSON.stringify((pkg as any).meoo?.['app-id'] ?? ''),
    },
    copy: {
      patterns: [],
      options: {},
    },
    jsMinimizer: 'esbuild',
    framework: 'react',
    compiler: {
      type: 'vite',
      vitePlugins: [
        {
          name: 'postcss-config-loader-plugin',
          config(config) {
            // 通过 postcss 配置注册 tailwindcss 插件
            if (typeof config.css?.postcss === 'object') {
              config.css?.postcss.plugins?.unshift(tailwindcss());
            }
          },
        },
        {
          name: 'hmr-config-plugin',
          config() {
            return;
          },
        },
        {
          // H5 预览：把所有第三方裸依赖在首次预打包时就声明进去。
          // 否则 dev server 冷启动时漏掉某个包（如 zustand），等到页面真正 import
          // 才会触发「重新预打包 + 整页 reload」，此时旧代次的依赖 chunk 与新代次的
          // react chunk 混用，React 实例变成 null，组件里第一个 hook 调用即崩溃。
          name: 'h5-optimize-deps-plugin',
          config(config) {
            if (!isH5) return;
            const include = [
              'react',
              'react-dom',
              'react-dom/client',
              'zustand',
              '@tarojs/taro',
              '@tarojs/components',
              '@supabase/supabase-js',
            ];
            config.optimizeDeps = config.optimizeDeps ?? {};
            config.optimizeDeps.include = Array.from(
              new Set([...(config.optimizeDeps.include ?? []), ...include]),
            );
            // 大图独立产出，避免被 base64 内联进首屏 JS。
            config.build = config.build ?? {};
            config.build.assetsInlineLimit = 0;
          },
        },
        ...(isH5
          ? []
          : [
              ...(useLegacySupabaseUrlPlugin
                ? [
                    meooSupabaseUrlPlugin({
                      url: (pkg as any).meoo?.['api-url'] ?? '',
                      urlId: (pkg as any).meoo?.['app-id'] ?? '',
                    }),
                  ]
                : []),
              UnifiedViteWeappTailwindcssPlugin({
                rem2rpx: true,
                cssEntries: [path.resolve(__dirname, '../src/app.css')],
              }),
            ]),
      ],
    },
    mini: {
      postcss: {
        pxtransform: {
          enable: true,
          config: {},
        },
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
          config: {
            namingPattern: 'module', // 转换模式，取值为 global/module
            generateScopedName: '[name]__[local]___[hash:base64:5]',
          },
        },
      },
    },
    h5: {
      publicPath: './',
      staticDirectory: 'static',
      router: {
        mode: 'hash',
      },
      devServer: {
        port: 3015,
        host: '0.0.0.0',
        strictPort: true,
        open: false,
        hmr: {
          overlay: false,
        },
      },
      miniCssExtractPluginOption: {
        ignoreOrder: true,
        filename: 'css/[name].[hash].css',
        chunkFilename: 'css/[name].[chunkhash].css',
      },
      postcss: {
        autoprefixer: {
          enable: true,
          config: {},
        },
        pxtransform: {
          enable: true,
          config: {
            platform: 'h5',
          },
        },
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
          config: {
            namingPattern: 'module', // 转换模式，取值为 global/module
            generateScopedName: '[name]__[local]___[hash:base64:5]',
          },
        },
      },
    },
    rn: {
      appName: 'dsa-visual-lab',
      postcss: {
        cssModules: {
          enable: false, // 默认为 false，如需使用 css modules 功能，则设为 true
        },
      },
    },
  };

  process.env.BROWSERSLIST_ENV = process.env.NODE_ENV;

  if (process.env.NODE_ENV === 'development') {
    // 本地开发构建配置（不混淆压缩）
    return merge({}, baseConfig, devConfig);
  }
  // 生产构建配置（默认开启压缩混淆等）
  return merge({}, baseConfig, prodConfig);
});
