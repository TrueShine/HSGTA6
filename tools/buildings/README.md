# 화순읍 건물 데이터 만들기

아래 절차는 지도 갱신용입니다. 게임을 실행할 때는 Python과 외부 지도 서버가 필요하지 않습니다.

## 재생성

저장소 최상위에서 실행합니다. Python 3.14, PyArrow 27, Shapely 2.2로 건물 추출과 층수 보정을 확인했습니다. OSM 파일을 읽는 단계에는 osmium도 필요합니다.

```sh
python tools/sources.py
python tools/osm.py
python tools/buildings/extract.py --release 2026-12-16.0
python tools/buildings/enrich.py
python -m unittest discover -s tools/buildings
```

1. 앞의 두 명령으로 `.cache/eup.geojson`과 `.cache/osm.json`을 준비합니다. 이번 지도에 사용한 OSM 파일의 기준 시각은 2026-12-26 21:21:21 UTC입니다. 새로 내려받는 [Geofabrik 한국 자료](https://download.geofabrik.de/asia/south-korea.html)는 시점에 따라 달라집니다.
2. `extract.py`는 읍 경계를 감싸는 사각형에 걸치는 Overture 자료를 선택합니다. 지하 건물, 유효하지 않은 도형과 정규화한 뒤 완전히 일치하는 중복 도형을 제외합니다. 이 단계의 `.cache/buildings.geojson`에는 읍 외곽까지 포함해 5,695개의 도형이 있습니다.
3. `enrich.py`는 공공데이터포털에서 한국부동산원 CSV 두 개를 받아 `.cache/`에 보관합니다. 기존 건물은 `buildings-enriched.geojson`에, 추정 배치한 신축 아파트는 `buildings-recent.geojson`에 따로 씁니다. 이후 [world.py](../world.py)가 두 파일에 화순읍 경계와 게임의 표시 기준을 적용합니다.

Overture에서 과거 버전 제공을 종료한 경우 `--release`를 생략하면 [카탈로그](https://stac.overturemaps.org/catalog.json)의 최신 버전을 사용합니다. 지도 시점이 바뀌면 단지 경계와 건물 수를 다시 확인합니다. 이미 개별 동이 표시되는 신축 단지는 `enrich.py`의 `RECENT`에서 빼고 `ADDRESSES`로 옮깁니다. 한국부동산원 자료를 갱신할 때는 두 첨부파일 번호와 `.cache/reb-complexes.csv`, `.cache/reb-towers.csv`를 동일한 기준일로 함께 교체합니다.

## 층수와 추정 범위

한국부동산원의 기본정보에서 주소에 ‘화순군 화순읍’이 포함된 단지를 고르고 `단지고유번호`로 동정보를 연결했습니다. 도로명주소와 대조한 OSM 단지 또는 건물 경계 안에 대표점이 있는 아파트 도형에 지상층수를 적용했습니다. 중간 데이터의 `floor_source`에는 다음 기준이 기록됩니다.

| 구분 | 도형 수 | 적용 기준 |
| --- | ---: | --- |
| `reb-tower` | 39 | 동 번호가 일치한 기록의 지상층수를 사용합니다. 미륭타운은 지도 101~103동이 동정보의 1~3동에 해당합니다. |
| `reb-uniform` | 43 | 동이 하나이거나 모든 동의 층수가 같습니다. 부영6차처럼 지도에서 한 동이 여러 도형으로 나뉘는 경우도 포함합니다. |
| `reb-complex-estimate` | 51 | 동 번호를 확인할 수 없는 도형은 중심점 위도, 경도 오름차순으로 정렬합니다. 단지 내 남은 동 번호 순으로 층수를 배정해 분포를 유지합니다. 개별 동의 층수는 추정입니다. |
| `reb-complex-profile` | 6 | 단지 경계와 공시 동수·층수를 참고해 각 동의 위치, 방향, 평면을 추정했습니다. `modeled_footprint: true`로 표시합니다. |

두 신축 단지는 쌍충로 52 화순센텀모아엘가트레뷰(32·32·32층)와 시장길 13 힐스테이트 화순 2차(35·37·35층)입니다. 기존 자료 중 이 단지들 안에 있던 용도 미상 도형 4개를 제외했습니다. 생성한 여섯 도형이 단지 경계 안에 있으며 다른 건물과 OSM 도로 중심선에 겹치지 않는지 검사합니다. 층수에서 환산한 높이, 출처에 없는 외관, 지붕 등은 게임용 추정치입니다.

## 원자료와 이용 조건

- [Overture Maps Foundation Buildings](https://docs.overturemaps.org/attribution/#buildings), [2026-12-16.0 자료 항목 00497](https://stac.overturemaps.org/2026-12-16.0/buildings/building/00497/00497.json). 건물 데이터베이스와 파생 지도 데이터베이스에는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)을 적용합니다.
- © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright). Overture 건물에 포함된 OSM 자료의 기준일은 2026-11-29입니다.
- Qian Shi 외 (2023), [A First High-quality Vector Data of Buildings in East Asian Countries Based on a Comprehensive Large-scale Mapping Framework](https://doi.org/10.5281/zenodo.8174931), Zenodo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Overture에 반영된 기계학습 기반 도형을 지역별로 선별하고 일부를 보정했습니다.
- 한국부동산원 공동주택 단지 식별정보 [기본정보](https://www.data.go.kr/data/15106861/fileData.do) 및 [동정보](https://www.data.go.kr/data/15106866/fileData.do), 2026-08-31 기준. 공공데이터포털에서 두 자료 모두 이용허락범위를 제한 없음으로 표시합니다.
