# 시론, 제스코 어택과 타이칸 터보 GT

세 차종 모두 실차 치수를 기준으로 앞뒤 단면과 유리, 휠 아치, 램프와 공력 부품을 직접 설계한 게임용 모델이다. [차체 정의](../public/src/hypercars.js)는 [단면과 창문 생성 코드](../public/src/track-icons.js)를 다른 스포츠카 5종과 공유한다.

| 차량과 제원 출처 | 전장 × 전폭 × 전고 | 축간거리 | 게임에서 확인할 부분 |
| --- | --- | --- | --- |
| [부가티 시론](https://bugatti-newsroom.imgix.net/6670487131d99cf64fc74076/211122_BU_Chiron%20ENG-1.pdf) | 4,544 × 2,038 × 1,212 mm | 2,711 mm | 앞쪽의 말발굽 모양 그릴, 좌우 4개씩 배치한 전조등, 투톤 차체와 C자 옆선, 가로로 이어지는 후미등 |
| [코닉세그 제스코 어택](https://www.koenigsegg.com/technical-specifications-jesko-attack) | 4,626 × 2,030 × 1,210 mm | 2,700 mm | 차체를 감싸는 앞유리, 긴 지붕 흡기구, 굽은 대형 윙과 양끝의 라임색 선, 중앙 배기구 |
| [포르쉐 타이칸 터보 GT 바이작 패키지](https://newsroom.porsche.com/dam/jcr%3Ac96cbebc-3745-4700-b385-981a9c4fe91d/pag-taycan-turbo-gt-weissachpaket-td-en.pdf.PDF) | 4,968 × 1,998 × 1,378 mm | 2,900 mm | 네 개의 문, 네 갈래 전조등, 전면 공기 통로, 고정식 리어 윙과 후방 디퓨저, 전기차 번호판 |

[부가티의 시론 디자인 설명](https://newsroom.bugatti.com/press-releases/geneva-international-motor-show-2016)과 [제스코 어택 소개](https://www.koenigsegg.com/model/jesko-attack)를 외형 설계에 참고했다. 앞뒤 차축의 배분, 타이어 반경, 윙 각도와 돌출량, 공력 부품 모양, 충돌 질량, 가속·조향·최고 속도는 게임에 맞춘 근삿값이다. 엔진과 모터 소리는 Web Audio로 합성한다.

[차체 테스트](../tests/track-specials.test.mjs)는 좌우 램프와 앞뒤 번호판이 가려지지 않는지, 휠 아치의 여유 공간, 도색 전후의 형태와 차종별 특징을 검사한다.
