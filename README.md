# 화순 드라이브

**[hsgta6.j1n.uk에서 바로 플레이](https://hsgta6.j1n.uk/)**

전남광주통합특별시 화순군 화순읍을 자유롭게 달리고 걸어 다니는 1인용 3D 웹 게임입니다. 광덕로에서 바로 출발합니다. 지도에서 화순역과 꽃강길 등 13개 장소를 선택하거나 도로에 직접 목적지를 찍을 수 있습니다.

## 조작

| PC | 동작 |
| --- | --- |
| W A S D 또는 방향키 | 가속, 감속과 후진, 좌우 조향, 도보 이동 |
| Shift · Space | 부스트와 제동, 걸을 때는 달리기와 점프 |
| F | 정차 후 승하차 |
| M · J · G | 지도, 미션, 차고 |
| 마우스 드래그와 휠 · C · V | 시점 회전과 확대, 시점 변경, 뒤 보기 |
| H · N | 경적, 음향 전환 |
| B · P | 날씨와 시간대 전환, 사진 모드 |
| R · Esc | 도로 복귀, 일시정지와 설정 |

휴대폰에서는 왼쪽 버튼으로 조향하고 오른쪽 화살표로 가속합니다. 미니맵을 누르면 전체 지도가 열립니다. 왼쪽 위 깃발로 미션을 고르고 일시정지 메뉴에서 차고를 열 수 있습니다. 프레임이 느리면 설정에서 화질을 절전으로 바꿔 보세요.

**220번 운전석**을 시작하면 중앙병원에서 교육청까지 다섯 곳에 차례로 정차합니다. 목적지 표지 근처에서 2초간 멈추면 다음 정류장을 안내합니다. 광덕로 스프린트, 장날 배달, 화순천의 밤, 수만리 힐클라임도 있습니다. 방문 지점과 최고 기록은 브라우저에 저장됩니다.

## 지도와 표현 범위

화순읍 경계 안에서만 이동할 수 있습니다. 가공한 지도 면적은 약 69.46 km²이며 도로 중심선 합계 약 365.7 km에는 양방향 분리 차로와 좁은 진입로도 포함됩니다. 도로 폭을 고려해 건물 윤곽을 다듬었고 건물 3,437개를 표시합니다. 도로와 건물 위치, 표고 자료를 사용하고 일부 층수와 외벽, 간판, 가로수, 차로 폭은 게임에 맞춰 추정했습니다. 실시간 교통이나 실제 길 안내용이 아닙니다.

- [SGIS 행정동 경계](https://github.com/vuski/admdongkor) 2026-10-01판, [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 2026-12-26 UTC 자료, [Overture Maps](https://docs.overturemaps.org/attribution/#buildings) 2026-12-16.0 건물을 가공했습니다.
- [화순군 버스정보시스템](https://bis.hwasun.go.kr/busmap/lineSearch)의 200·217·220·228·급행1003번과 읍내 정류장 105곳을 참고했습니다. 노선 사이 이동, 정차 시간, 차량 도색과 배차는 게임용입니다.
- [지도 데이터](public/data/hwasun.json)는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 공개합니다. [표고 이용 조건](public/data/elevation-meta.json)과 [전체 자료 출처 및 이용 조건](https://hsgta6.j1n.uk/credits)을 확인해 주세요.
- 차량과 인물, 주요 시설은 코드로 모델링했고 Web Audio로 주행 효과음을 합성합니다. 이 게임은 독립 제작한 비공식 작품입니다.

## 로컬 실행과 검사

WebGL 2를 지원하는 브라우저와 Node.js 22 이상을 권장합니다. 실행에 별도의 패키지 설치, 지도 API 키, 계정이 필요하지 않습니다.

```sh
npm start
```

[로컬 게임 열기](http://127.0.0.1:47169/)

```sh
npm run check
npm test
```

TypeScript가 설치된 환경에서는 `tsc -p jsconfig.json`으로 JavaScript 타입을 검사할 수 있습니다. Cloudflare 배포 대상은 [cloudflare.config.ts](cloudflare.config.ts)의 도메인과 `public/` 안의 파일입니다. 해당 도메인을 관리하는 계정으로 Cloudflare CLI에 로그인한 상태에서 `cf deploy public --dry-run`으로 확인한 뒤 `npm run deploy`를 실행합니다.

## 지도를 갱신할 때

이미 제작한 지도 파일이 저장소에 들어 있습니다. 지도 재생성은 선택 사항입니다. Python과 osmium, Shapely, PyArrow를 사용합니다.

1. [건물 추출과 층수 보정](tools/buildings/README.md), [표고 생성](tools/terrain/README.md) 순서로 자료를 준비합니다.
2. `python tools/world.py`를 실행해 새 도로와 건물, 정류장을 연결합니다.
3. `python tools/verify_map.py`로 읍 경계, 건물 평면과 도로 폭의 겹침, 정류장과 노선을 검사합니다. 이어서 `npm test`로 실제 3D 모델의 창문과 차양, 주행 경로, 교통 시뮬레이션을 확인합니다.

원자료가 바뀌면 경계와 공동주택 동수, 도웅리 버스 연결로 등 현지 보정 사항을 다시 대조하세요. 내려받은 대용량 원자료와 브라우저 점검 결과는 공개 폴더 밖에 둡니다.
