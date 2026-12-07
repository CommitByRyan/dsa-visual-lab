export default defineAppConfig({
  pages: [
    'pages/index/index',
    'pages/map/index',
    'pages/me/index',
    'pages/node/index',
    'pages/lab/index',
    'pages/code-lab/index'
  ],
  tabBar: {
    color: '#b8b0a6',
    selectedColor: '#ff7f50',
    backgroundColor: '#ffffff',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '首页',
        iconPath: './assets/tabbar/house.png',
        selectedIconPath: './assets/tabbar/house-active.png'
      },
      {
        pagePath: 'pages/map/index',
        text: '图谱',
        iconPath: './assets/tabbar/network.png',
        selectedIconPath: './assets/tabbar/network-active.png'
      },
      {
        pagePath: 'pages/me/index',
        text: '我的',
        iconPath: './assets/tabbar/user.png',
        selectedIconPath: './assets/tabbar/user-active.png'
      }
    ]
  },
  window: {
    backgroundTextStyle: 'dark',
    navigationBarBackgroundColor: '#FFF9F0',
    navigationBarTitleText: '数据结构可视化学习',
    navigationBarTextStyle: 'black',
    backgroundColor: '#FFFAF0'
  }
})
