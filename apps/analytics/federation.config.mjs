import { withNativeFederation, fromPackageJson } from '@angular-architects/native-federation/config';

export default withNativeFederation({
  name: 'analytics',



  exposes: {
    './ROUTES': './apps/analytics/src/app/remote.ts',
  },

  //shareScope: autoShareScope({level: 'minor'}),

  shared: fromPackageJson({ singleton: true, strictVersion: true, requiredVersion: 'auto', build: 'package' })
    .patch(['@angular/*'], {includeSecondaries: { keepAll: true } } )
    // primeng хранит сгенерированную тему в состоянии модуля (@primeuix/styled), поэтому его
    // вторичные входные точки общие: иначе каждое приложение грузит свою копию, она не получает
    // пресет темы, и контролы чужого рендера остаются без CSS-переменных
    .patch(['primeng'], {includeSecondaries: { keepAll: true } } ),

  //sharedMappings: mappingsFromWorkspace({ singleton: true }).filter(['@my-org/*']).get(),

  // Пресеты темы идут в бандл приложения: подпуть /aura не резолвится через import map
  skip: [
    '@primeuix/themes',
    'rxjs/ajax',
    'rxjs/fetch',
    'rxjs/testing',
    'rxjs/webSocket',
  ],

  // Please read our docs about configuring native federation:
  // https://native-federation.com/docs/v4/angular-adapter/configuration/

  features: {
    denseChunking: true,
    denseExternals: true,
    strictImports: false
  },
});
