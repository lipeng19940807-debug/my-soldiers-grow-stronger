import {TREE_BY_ID,TREE_CHAPTERS,treeChapterLimit} from './tree-data.js';

const CAMPS=[
 {art:'wood',landmark:'木墙与篝火',stage:'木石营'},
 {art:'stone',landmark:'矮墙与石哨塔',stage:'石垒营'},
 {art:'bronze',landmark:'青铜熔炉与旗幡',stage:'青铜寨'},
 {art:'iron',landmark:'马厩与护营符阵',stage:'铁卫营'},
 {art:'fire',landmark:'火药工坊与炼丹塔',stage:'火药金丹营'},
 {art:'rifle',landmark:'线膛枪棚、轻炮工场与雷符练兵台',stage:'线膛旗阵营'},
];

export function expeditionCampEra(profile){
 const limit=treeChapterLimit(profile);
 const researched=(profile.tree?.learned??[]).map(id=>TREE_BY_ID.get(id)).filter(node=>node&&node.chapter<limit);
 const chapter=Math.min(CAMPS.length-1,Math.max(0,...researched.map(node=>node.chapter)));
 const buildings=Object.keys(profile.tree?.buildings??{}).map(id=>TREE_BY_ID.get(id))
  .filter(node=>node?.lane==='B'&&node.chapter<limit);
 const production=profile.expedition?.production;
 return {...CAMPS[chapter],chapter,chapterName:TREE_CHAPTERS[chapter],
  buildings:buildings.length,recentBuildings:buildings.slice(-3),productionSites:(production?.farm??0)+(production?.shop??0)};
}
