import { pixelName } from './views'

// School-hosted photographs. Open on demand, without bundling third-party images.
// Identifiers map to the local reference catalogues for each campus.
const photos: Record<'binhai' | 'machangdao', Record<string, string>> = {
  binhai: {
    滨海主楼: 'https://bhws.tjfsu.edu.cn/xxfj/1.jpg', // P03
    滨海图书馆: 'https://bhws.tjfsu.edu.cn/UploadFile/20261207040232904.png', // P07
    报告厅: 'https://bhws.tjfsu.edu.cn/images/xxgk2.jpg', // P04
    阅新广场: 'https://bhws.tjfsu.edu.cn/images/xxgk3.jpg', // P05
    映清湖: 'https://bhws.tjfsu.edu.cn/xxfj/4.jpg', // P13
    映清湖观景台: 'https://zsb.tjfsu.edu.cn/images/24/05/08/19jqtlpxpq/2.jpg', // P31
    体育场: 'https://bhws.tjfsu.edu.cn/UploadFile/2026091708522396.jpg', // P10
    体育场主席台: 'https://bhws.tjfsu.edu.cn/UploadFile/20250919084346902.jpg', // 5838-9
    体育场升旗台: 'https://bhws.tjfsu.edu.cn/UploadFile/20260930083727873.png', // 6320-3
    体育场南入口: 'https://bhws.tjfsu.edu.cn/UploadFile/20250605020034789.jpg', // 5789-0
    篮球场: 'https://bhws.tjfsu.edu.cn/UploadFile/20260923052841611.png', // 6306-4
    网球馆: 'https://bhws.tjfsu.edu.cn/UploadFile/20250605020109190.jpg', // 5789-3
    一号教学楼:
      'https://www.tjfsu.edu.cn/_upload/article/images/8a/e8/030ab8f849f0982510273b384c6c/d3f8517b-9a2b-4f78-bdcc-bd1f3f21e3e7.jpg', // P33
    二号教学楼: 'https://bhws.tjfsu.edu.cn/UploadFile/20260917093016727.png', // P19
    三号教学楼:
      'https://www.tjfsu.edu.cn/_upload/article/images/77/77/7a4f89c3464ca18f056f8a8c426a/e8f80238-4bf4-43e6-8286-4e85b162a45d.png', // P08
    学府路门: 'https://bhws.tjfsu.edu.cn/UploadFile/20210311111026845.jpg', // P35
    第11学生公寓:
      'https://www.tjfsu.edu.cn/_upload/article/images/77/77/7a4f89c3464ca18f056f8a8c426a/b28fa5d6-534a-4acf-8a46-950c3458344f.png', // P09
    第12学生公寓:
      'https://www.tjfsu.edu.cn/_upload/article/images/77/77/7a4f89c3464ca18f056f8a8c426a/b28fa5d6-534a-4acf-8a46-950c3458344f.png', // P09
    第13学生公寓:
      'https://www.tjfsu.edu.cn/_upload/article/images/77/77/7a4f89c3464ca18f056f8a8c426a/b28fa5d6-534a-4acf-8a46-950c3458344f.png', // P09
  },
  machangdao: {
    校史馆:
      'https://www.tjfsu.edu.cn/_upload/article/images/d0/8c/b9ad457448e896c536373b5872de/720a056c-6bef-4171-bf4d-e0d18f8e4169.jpg', // M70

    绍兴道门: 'https://kszx.tjfsu.edu.cn/__local/3/AA/E7/AB54CDC5570E6758FC6EDE61504_1321844D_307C.jpeg', // M33
    钟楼: 'https://www.tjfsu.edu.cn/_upload/article/images/3b/55/17b88b3441ac9edbd0056a024322/8c69fab3-8c09-4d48-acce-edb2ff5b0eb9.jpg', // M31
    钟楼前喷泉:
      'https://www.tjfsu.edu.cn/_upload/article/images/f7/15/24980b3b4b59aea2a5d224385399/47cac92e-4688-4781-a5fe-5e228e83e4ca.jpg', // M05
    马场道门:
      'https://www.tjfsu.edu.cn/_upload/article/images/ab/d2/04b2deeb4476864ac4917bde0359/fefaf93a-f300-4bde-990f-e7b117acdf62.png', // M03
    体育场:
      'https://www.tjfsu.edu.cn/_upload/article/images/16/6c/90e9c3b04ece802d5c951c402ced/88f8a9cf-d56f-4fa7-8fb1-76d6cb3543a2.jpg', // M27
    体育场主席台:
      'https://www.tjfsu.edu.cn/_upload/article/images/16/6c/90e9c3b04ece802d5c951c402ced/47c385e7-b08b-4e8f-8f95-2b047fd39713.jpg', // M26
    和平楼:
      'https://www.tjfsu.edu.cn/_upload/article/images/f7/15/24980b3b4b59aea2a5d224385399/23615fec-7e98-4007-b676-53046acb36b6.jpg', // M45
    和平楼语言墙:
      'https://www.tjfsu.edu.cn/_upload/article/images/f7/15/24980b3b4b59aea2a5d224385399/9c6e0a8d-8a1c-4a1a-937c-55b0b2ea1c0e.jpg', // M44
    国际交流中心: 'https://isa.tjfsu.edu.cn/images/21/03/24/1g9gyefexr/db0r_image004.jpg', // M46
    逸夫教学楼:
      'https://www.tjfsu.edu.cn/_upload/article/images/f0/c5/82d624064fc2bea3829bf7b0833e/168f543d-c56d-42d9-8a2c-8586c7b777bb.jpg', // M35
    逸夫楼西配楼:
      'https://www.tjfsu.edu.cn/_upload/article/images/f0/c5/82d624064fc2bea3829bf7b0833e/a9e755de-739b-4aad-b682-0bf05eb0e747.jpg', // M34
    体育馆东侧停车场:
      'https://www.tjfsu.edu.cn/_upload/article/images/15/42/f8f24ff54a4c95fd378bf23bcf3f/1417bbd8-c560-4959-8ec0-430b3278d86b.png', // M51
  },
}

export function campusPhoto(map: keyof typeof photos, name: string) {
  const key = map === 'binhai' ? pixelName(name) : name
  return Object.hasOwn(photos[map], key) ? photos[map][key] : undefined
}
