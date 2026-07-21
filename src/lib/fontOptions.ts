export interface PlacardFontOption {
  id: string;
  label: string;
  value: string;
  fontUrl: string;
  postscriptName?: string;
  usesBoldFace?: boolean;
}

export const placardFontOptions: PlacardFontOption[] = [
  {
    id: "microsoft-yahei",
    label: "微软雅黑",
    value: "Microsoft YaHei, SimHei, PingFang SC, sans-serif",
    fontUrl: "/fonts/msyh.ttc",
    postscriptName: "MicrosoftYaHei"
  },
  {
    id: "simhei",
    label: "黑体",
    value: "SimHei, Microsoft YaHei, sans-serif",
    fontUrl: "/fonts/simhei.ttf"
  },
  {
    id: "simsun",
    label: "宋体",
    value: "SimSun, STSong, serif",
    fontUrl: "/fonts/simsun.ttc",
    postscriptName: "SimSun"
  },
  {
    id: "kaiti",
    label: "楷体",
    value: "KaiTi, STKaiti, serif",
    fontUrl: "/fonts/simkai.ttf"
  },
  {
    id: "fz-xiaobiaosong",
    label: "方正小标宋简体",
    value: "FZXiaoBiaoSong-B05S, '方正小标宋简体', STZhongsong, SimSun, serif",
    fontUrl: "/fonts/private/fz-xiaobiaosong.ttf"
  },
  {
    id: "fz-fangsong",
    label: "方正仿宋简体",
    value: "FZFangSong-Z02S, '方正仿宋简体', FangSong, STFangsong, serif",
    fontUrl: "/fonts/private/fz-fangsong.ttf"
  },
  {
    id: "fangsong-gb2312",
    label: "仿宋_GB2312/GB2313",
    value: "FangSong_GB2312, '仿宋_GB2312', '仿宋GB2312', '仿宋GB2313', FangSong, STFangsong, serif",
    fontUrl: "/fonts/private/fangsong-gb2312.ttf"
  },
  {
    id: "fz-heiti",
    label: "方正黑体简体",
    value: "FZHei-B01S, '方正黑体简体', SimHei, Microsoft YaHei, sans-serif",
    fontUrl: "/fonts/private/fz-heiti.ttf"
  },
  {
    id: "stzhongs",
    label: "华文中宋",
    value: "STZhongsong, '华文中宋', SimSun, serif",
    fontUrl: "/fonts/stzhongs.ttf"
  }
];

export function findPlacardFontOption(fontFamily: string) {
  return placardFontOptions.find((option) => option.value === fontFamily);
}