import { initFederation } from '@angular-architects/native-federation';

// Относительный путь работает и с корня, и из подкаталога GitHub Pages
initFederation('assets/federation.manifest.json', {
  hostRemoteEntry: { url: './remoteEntry.json' },
})
  .catch((err) => console.error(err))
  .then(() => import('./bootstrap'))
  .catch((err) => console.error(err));
