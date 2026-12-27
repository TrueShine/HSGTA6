# 화순읍 표고

게임은 OpenTopography가 배포하는 Copernicus DEM GLO-30 DGED 2023_1 표고를 사용한다. Copernicus가 공개한 다음 판인 2024_1에서 바뀐 지역은 스페인이다. 원자료는 건물과 수관 높이가 포함된 디지털 표면 모델이다. 격자 간격은 1초각이며 화순에서는 동서 약 25m, 남북 약 31m다. 건물별 높이와 최근 공사의 현황은 이 자료만으로 구분할 수 없다. [Copernicus 판별 변경 내역](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) · [OpenTopography 원자료](https://portal.opentopography.org/datasetMetadata?otCollectionID=OT.032021.4326.1)

## 재생성

Python 3.11 이상에서 다음 명령으로 원본 GeoTIFF를 받아 게임에 포함된 격자를 다시 생성한다. 첫 실행 시 두 개의 원본 타일을 임시 폴더에 저장한다. 다운로드한 타일이 있으면 `--cache`로 그 폴더를 지정할 수 있다.

```sh
python3 tools/terrain/build.py
```

`public/data/elevation.bin`은 1m 단위의 부호 있는 16비트 리틀엔디언 정수 배열이다. 첫 행은 북쪽, 첫 열은 서쪽이다. 메타데이터의 경계는 바깥쪽 격자점의 중심을 가리킨다. 경위도는 WGS84, 높이는 EGM2008 기준이다. 경위도를 실수형 격자 좌표로 바꾸려면 `x = (경도 - west) / stepDegrees`, `y = (north - 위도) / stepDegrees`를 쓴다. 정수 좌표의 배열 인덱스는 `y * width + x`다.

## 이용 조건

표고 파일과 표고를 사용한 파생물에는 [Copernicus WorldDEM-30 라이선스](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf)가 적용된다. 재배포 시 아래 표시와 원자료의 이용 조건을 함께 제공해야 한다.

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
