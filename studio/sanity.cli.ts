import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {
    projectId: 'sdnf12aa',
    dataset: 'production',
  },
  studioHost: 'kamayakoi',
  /**
   * Enable auto-updates for studios.
   * Learn more at https://www.sanity.io/docs/cli#auto-updates
   */
  deployment: {
    autoUpdates: true,
    appId: 'di07jixik6nilgfn7cgvqibz',
  },
})
