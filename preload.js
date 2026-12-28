const { contextBridge, ipcRenderer, webUtils } = require('electron');
const inv = c => (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('api', {
  versions: inv('versions'), launch: inv('launch'), launchCancel: inv('launch:cancel'), runningList: inv('running:list'), java: inv('java:list'), javaAdd: inv('java:add'), icons: inv('icons'),
  instList: inv('inst:list'), instAdd: inv('inst:add'), instRm: inv('inst:rm'), instToggle: inv('inst:toggle'), instOpen: inv('inst:open'), instDelete: inv('inst:delete'),
  authState: inv('auth:state'), authLogin: inv('auth:login'), authCancel: inv('auth:cancel'),
  uiZoom: inv('ui:zoom'), javaAssist: inv('java:assist'), javaDownload: inv('java:download'), sysInfo: inv('sys:info'),
  dlState: inv('dl:state'), dlPause: inv('dl:pause'), dlResume: inv('dl:resume'), dlLimit: inv('dl:limit'), dlRetry: inv('dl:retry'), dlClear: inv('dl:clear'),
  accList: inv('acc:list'), accSelect: inv('acc:select'), accRemove: inv('acc:remove'), accMove: inv('acc:move'), accAddOffline: inv('acc:addOffline'), accRefresh: inv('acc:refresh'),
  skinPick: inv('skin:pick'), skinApply: inv('skin:apply'), stop: inv('game:stop'), loaderVersions: inv('loader:versions'),
  mrSearch: inv('mr:search'), mrInstall: inv('mr:install'), capeSet: inv('cape:set'), skinHist: inv('skin:hist'), skinUse: inv('skin:use'), skinHistDel: inv('skin:histdel'),
  shortcutCreate: inv('shortcut:create'), launchPending: inv('launch:pending'),
  appVersion: inv('app:version'), updCheck: inv('upd:check'), updDownload: inv('upd:download'), updInstall: inv('upd:install'),
  presence: inv('rpc:set'), rpcInfo: inv('rpc:info'),
  instCounts: inv('inst:counts'), elyOAuth: inv('ely:oauth'), elyInfo: inv('ely:info'), netCheck: inv('net:check'), imgFetch: inv('img:fetch'), elyLogin: inv('ely:login'), mrpackExport: inv('mrpack:export'), mrModpack: inv('mr:modpack'),
  mrPlan: inv('mr:plan'), iconPick: inv('icon:pick'), mrIdentify: inv('mr:identify'), mrCategories: inv('mr:categories'), mrProject: inv('mr:project'), openUrl: inv('open:url'), shotCopy: inv('shot:copy'), mrApply: inv('mr:apply'),
  profileExport: inv('profile:export'), profileImport: inv('profile:import'), profileCopy: inv('profile:copy'), instCopy: inv('inst:copy'),
  pathOf: f => webUtils.getPathForFile(f),
  srvList: inv('srv:list'), srvAdd: inv('srv:add'), srvRm: inv('srv:rm'),
  conList: inv('con:list'), conGet: inv('con:get'), conClear: inv('con:clear'), conLatest: inv('con:latest'), conOpenLog: inv('con:openLog'), conUpload: inv('con:upload'),
  compatCheck: inv('compat:check'), crashExplain: inv('crash:explain'), clipWrite: inv('clip:write'), clipRead: inv('clip:read'), bgPick: inv('bg:pick'), bgClear: inv('bg:clear'),
  getConfig: inv('cfg:get'), setConfig: inv('cfg:set'), locale: inv('locale'),
  on: (ch, f) => ipcRenderer.on(ch, (_, ...a) => f(...a))
});
