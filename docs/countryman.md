# 2022 MINI John Cooper Works Countryman ALL4

[차체 모델](../public/src/countryman.js)은 2세대 컨트리맨의 부분 변경형인 F60 LCI에 맞춰 작성했습니다. [MINI 코리아 JCW 브로슈어 5쪽](https://www.mini.co.kr/content/dam/MINI/marketKR/mini_co_kr/Models/jcw_new/20210608_TECHNICAL/JCW_WEB_Brochure_2.pdf.asset.1623121073623.pdf#page=5)에서 짙은 녹색 차체와 붉은 지붕·미러·보닛의 조합을 확인했습니다. [2022년 독일 JCW 카탈로그 표지와 6·11쪽](https://autocatalogarchive.com/wp-content/uploads/2022/06/Mini-Countryman-JCW-2022-GER.pdf#page=6)에서 벌집 그릴의 붉은 가로 선, 양쪽 흡기구, 문 아래의 두 줄 무늬, 수직 반사판, 뒷유리 위 스포일러를 대조했습니다.

## 제원과 게임에서의 처리

[MINI 2022년 6월 공식 제원표](https://www.mini.co.za/content/dam/MINI/marketZA/mini_co_za/New-LCI-Pricelist/727706_MINI_F60_MINI_Countryman_June_2022.pdf.asset.1655809793647.pdf#page=2)의 JOHN COOPER WORKS 열을 기준으로 삼았습니다. 차축 위치는 [같은 해 6월 F60 치수도](https://www.mini.com.tw/content/dam/MINI/marketTW/mini_com_tw/e-brochure/20220616%20MINI%20F60%20LCI%20Countryman.pdf#page=7)의 오버행과 축거를 사용했습니다.

| 항목 | 자료의 수치 | 모델에 적용한 값 |
| --- | --- | --- |
| 전장·전폭·전고 | 4,297 × 1,822 × 1,557 mm | 4.297 × 1.822 × 1.557 m |
| 축거 | 2,670 mm | 차체 중심에서 앞 1.3145 m, 뒤 1.3555 m |
| 앞·뒤 오버행 | 834 mm, 793 mm | 앞 0.834 m, 뒤 0.793 m |
| 앞·뒤 윤거 | 1,565 mm, 1,567 mm | 공용 바퀴 배치에는 평균 1.566 m 사용 |
| 타이어 | 225/50 R18 | 이론상 반지름 0.3411 m |
| 최저지상고 | 165 mm | 차체 최저점 0.165 m |

차체의 앞은 로컬 좌표의 −Z를 향합니다. 공용 휠은 차체 메시와 별도로 회전하고, 번호판 바탕은 앞쪽 높이 0.491 m, 뒤쪽 높이 0.735 m에 배치합니다. [BMW 그룹의 부분 변경 안내](https://www.press.bmwgroup.com/netherlands/article/attachment/T0311685NL/455344#page=3)에 나온 LED 전조등과 유니언잭 모양의 후미등은 주간등, 야간등, 제동등 재질을 구분했습니다.

기본 녹색 `#254b40`과 붉은색 `#d71926`은 게임 조명에 맞춰 정한 색입니다. 각 패널의 곡률과 세부 부품 치수는 사진을 참고해 근사했습니다. 지붕 레일과 파노라마 유리는 게임에 적용한 선택 사양입니다. 외부 이미지, 제조사 로고나 기존 3D 에셋을 포함하지 않습니다.

## 확인

```sh
node --test tests/countryman.test.mjs
```

검사에서는 차체 크기, 바퀴 주변의 여유 공간, 삼각형 면적, 조명 재질과 방향, 번호판 위치 및 차체 색상 변경을 확인합니다.
