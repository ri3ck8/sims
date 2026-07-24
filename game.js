import Main from './js/main';

if (wx.cloud) {
  wx.cloud.init({
    traceUser: true
  });
}

new Main();
