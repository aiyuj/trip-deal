// 코드 → 한국어 이름. MRT 공항 사전(getAirportDirectory)은 지방 공항(YGJ·MMY·OIT 등)이 빠져 있고
// 항공편 데이터는 항공사를 코드(LJ·7C…)로만 주므로, 화면에 보이는 이름은 여기서 고정해 둔다.
// 새 코드가 스냅샷에 들어오면 test/names.test.ts 가 실패하니 여기에 추가할 것.

// 도시 이름(공항 이름 말고, 사람들이 검색하는 도시명). 같은 도시의 공항은 같은 이름 → 목록에서 중복 제거된다.
const CITY_KO: Record<string, string> = {
  // 일본
  NRT: '도쿄', HND: '도쿄', TYO: '도쿄', KIX: '오사카', OSA: '오사카', UKB: '고베',
  FUK: '후쿠오카', CTS: '삿포로', OKD: '삿포로', OKA: '오키나와', NGO: '나고야',
  KOJ: '가고시마', KMJ: '구마모토', KKJ: '기타큐슈', KIJ: '니가타', TAK: '다카마쓰',
  TKS: '도쿠시마', MYJ: '마쓰야마', KMI: '미야자키', MMY: '미야코지마', SHI: '시모지시마',
  SDJ: '센다이', OIT: '오이타', OKJ: '오카야마', YGJ: '요나고', ISG: '이시가키',
  HKD: '하코다테', HIJ: '히로시마', NGS: '나가사키', HSG: '사가', AOJ: '아오모리',
  AXT: '아키타', KMQ: '고마쓰', FSZ: '시즈오카', TOY: '도야마', UBJ: '야마구치',
  ASJ: '아마미', IBR: '이바라키', IZO: '이즈모', TTJ: '돗토리', KCZ: '고치',
  HNA: '하나마키', FKS: '후쿠시마', AKJ: '아사히카와', KUH: '구시로', OBO: '오비히로',
  MMB: '메만베쓰',
  // 중화권
  TPE: '타이베이', KHH: '가오슝', HKG: '홍콩', MFM: '마카오', PEK: '베이징', PKX: '베이징',
  PVG: '상하이', CAN: '광저우', TAO: '칭다오', YNT: '옌타이',
  // 동남아
  BKK: '방콕', HKT: '푸껫', CNX: '치앙마이', DAD: '다낭', HAN: '하노이', SGN: '호찌민',
  CXR: '나트랑', PQC: '푸꾸옥', CEB: '세부', MNL: '마닐라', CRK: '클라크', TAG: '보홀',
  SIN: '싱가포르', KUL: '쿠알라룸푸르', BKI: '코타키나발루', DPS: '발리',
  // 대양주·미주
  GUM: '괌', SPN: '사이판', HNL: '호놀룰루', SYD: '시드니', MEL: '멜버른', AKL: '오클랜드',
  LAX: '로스앤젤레스', SFO: '샌프란시스코', SEA: '시애틀', JFK: '뉴욕',
  YVR: '밴쿠버', YYC: '캘거리', YYZ: '토론토',
  // 유럽·중동·중앙아시아
  LHR: '런던', CDG: '파리', FRA: '프랑크푸르트', AMS: '암스테르담', FCO: '로마',
  BCN: '바르셀로나', MAD: '마드리드', LIS: '리스본', PRG: '프라하', VIE: '빈',
  BUD: '부다페스트', ZRH: '취리히', HEL: '헬싱키', IST: '이스탄불',
  DXB: '두바이', AUH: '아부다비', DOH: '도하', ALA: '알마티',
};

const AIRLINE_KO: Record<string, string> = {
  // 한국
  KE: '대한항공', OZ: '아시아나항공', LJ: '진에어', '7C': '제주항공', TW: '티웨이항공',
  RS: '에어서울', BX: '에어부산', ZE: '이스타항공', YP: '에어프레미아', RF: '에어로케이',
  WE: '파라타항공', '4V': '플라이강원',
  // 일본
  JL: '일본항공', NH: '전일본공수', MM: '피치항공', GK: '젯스타재팬', BC: '스카이마크',
  // 중화권
  CI: '중화항공', BR: '에바항공', CX: '캐세이퍼시픽', HX: '홍콩항공', NX: '마카오항공',
  CA: '중국국제항공', MU: '중국동방항공', CZ: '중국남방항공', SC: '산둥항공',
  // 동남아
  VN: '베트남항공', VJ: '비엣젯항공', VZ: '타이비엣젯', '9G': '선푸꾸옥항공',
  TG: '타이항공', PR: '필리핀항공', '5J': '세부퍼시픽', MH: '말레이시아항공',
  OD: '바틱에어', TR: '스쿠트', SQ: '싱가포르항공', GA: '가루다인도네시아',
  BI: '로열브루나이항공',
  // 기타
  AC: '에어캐나다', AF: '에어프랑스', AI: '에어인디아', AS: '알래스카항공', AY: '핀에어',
  DL: '델타항공', EK: '에미레이트항공', ET: '에티오피아항공', EY: '에티하드항공',
  KC: '에어아스타나', LH: '루프트한자', LO: 'LOT 폴란드항공', LX: '스위스항공',
  QR: '카타르항공', SK: '스칸디나비아항공', TK: '터키항공', UA: '유나이티드항공',
  VS: '버진애틀랜틱',
};

export function cityKoName(code: string): string | null {
  return CITY_KO[code.toUpperCase()] ?? null;
}

// 모르는 코드는 코드 그대로(정보를 버리진 않는다), 항공사 정보가 없으면 null.
export function airlineKoName(code: string | null | undefined): string | null {
  if (!code) return null;
  return AIRLINE_KO[code.toUpperCase()] ?? code;
}
