//--------------------------------
//  MODULES
//--------------------------------
var gulp = require('gulp'),
  eslint = require('gulp-eslint-new'),
  connect = require('gulp-connect'),
  rename = require('gulp-rename'),
  uglify = require('gulp-uglify'),
  header = require('gulp-header'),
  wrap = require('gulp-wrap'),
  concat = require('gulp-concat'),
  babel = require('gulp-babel'),
  KarmaServer = require('karma').Server,
  pkg = require('./package.json'),

  //--------------------------------
  //  HELPERS
  //--------------------------------
  karmaConfig = function(singleRun) {
    return {
      basePath: __dirname,
      files: KARMA_FILES,
      frameworks: ['jasmine'],
      browsers: ['ChromeHeadless'],
      reporters: ['progress'],
      singleRun: singleRun
    };
  },
  TEST_FILES = 'test/**/*.spec.js',
  SRC_FILES = 'src/*.js',
  KARMA_FILES = [
    'demo/vendor/angular.min.js',
    'test/vendor/angular-mocks.js',
    SRC_FILES,
    TEST_FILES
  ],
  PORT = 9999;

//--------------------------------
//  TASKS
//--------------------------------

gulp.task('lint', function() {
  return gulp.src([
      'demo/scripts/directives.js',
      SRC_FILES,
      TEST_FILES
    ])
    .pipe(eslint({
      overrideConfigFile: 'eslint.config.js'
    }))
    .pipe(eslint.format())
    .pipe(eslint.failOnError());
});

gulp.task('test', function(done) {
  new KarmaServer(karmaConfig(true), function(exitCode) {
    done(exitCode ? new Error('Karma exited with code ' + exitCode) : undefined);
  }).start();
});

gulp.task('connect', function() {
  connect.server({
    root: 'demo',
    port: PORT,
    livereload: true
  });
});

gulp.task('server', gulp.series('connect', function() {
  // open v10+ is ESM-only, so it has to be loaded with a dynamic import
  return import('open').then(function(mod) {
    return mod.default("http://localhost:" + PORT);
  });
}));

gulp.task('reload', function() {
  return gulp.src('demo/**/*.*')
    .pipe(connect.reload());
});

gulp.task('build', function() {
  return gulp.src(SRC_FILES)
    .pipe(concat('featureFlags.js'))
    .pipe(wrap('(function(){\n<%= contents %>\n}());'))
    .pipe(header([
      '/*!',
      ' * <%= title %> v<%= version %>',
      ' *',
      ' * © <%= new Date().getFullYear() %>, <%= author.name %>',
      ' */\n\n'
    ].join('\n'), pkg))
    .pipe(babel({
      plugins: [['angularjs-annotate', { explicitOnly: false }]],
      compact: false,
      retainLines: true
    }))
    .pipe(gulp.dest('dist/'))
    .pipe(rename('featureFlags.min.js'))
    .pipe(uglify())
    .pipe(header([
      '/*! <%= title %> v<%= version %> © <%= new Date().getFullYear() %> <%= author.name %> */\n'
    ].join(''), pkg))
    .pipe(gulp.dest('dist/'))
    .pipe(gulp.dest('demo/scripts'));
});

gulp.task('dev', gulp.series('build', 'server', function() {
  gulp.watch(['demo/**/*.*'], ['reload']);
  gulp.watch(['demo/scripts/*.js', TEST_FILES], ['lint']);
  gulp.watch(SRC_FILES, ['lint', 'build']);
  new KarmaServer(karmaConfig(false)).start();
}));

gulp.task('precommit', gulp.series('lint', 'test', 'build'));
gulp.task('demo', gulp.series('build', 'server'));
gulp.task('default', gulp.parallel('precommit'));
