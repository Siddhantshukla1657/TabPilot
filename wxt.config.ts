import { defineConfig } from 'wxt';

// See https://wxt.dev/api/config.html
export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: ({ browser }) => {
    const isFirefox = browser === 'firefox';

    return {
      name: 'TabPilot — AI Browsing Assistant',
      description: 'Control web pages with natural language using your preferred LLM provider.',
      version: '0.1.0',
      permissions: [
        'storage',
        'activeTab',
        'tabs',
        'scripting',
        'declarativeNetRequest',
        ...(isFirefox ? [] : ['sidePanel']),
      ],
      optional_permissions: isFirefox ? [] : ['debugger'],
      host_permissions: ['*://*/*'],
      action: {
        default_title: 'Open TabPilot',
      },
      ...(isFirefox
        ? {
            sidebar_action: {
              default_panel: 'entrypoints/sidepanel/index.html',
              default_title: 'TabPilot',
            },
            browser_specific_settings: {
              gecko: {
                id: 'tabpilot@extension',
                strict_min_version: '115.0',
                data_collection_permissions: {
                  required: ['none'],
                },
              },
            },
          }
        : {
            side_panel: {
              default_path: 'entrypoints/sidepanel/index.html',
            },
          }),
    };
  },
});
