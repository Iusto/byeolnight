import unittest
from unittest.mock import patch

from sources import collect, parse_kasi, parse_kasma, parse_science


KASI_REGIONS = ("서울", "경기도", "강원도", "충청도", "전라도", "경상도", "제주도")


def kasi_page():
    overview = "".join(
        f'<li><a href="javascript:">{region}</a></li>' for region in KASI_REGIONS
    )
    groups = "".join(
        f'<strong class="location-size">{region}<em>(1)</em></strong>'
        f'<ul class="list areaList mobile"><li class="area1">'
        f'<a href="#internal">{region}별학교</a></li></ul>'
        for region in KASI_REGIONS
    )
    return (
        f'<div class="sunMoonMap observatory main_map"><ul class="Map Korea">{overview}</ul></div>'
        f'<div class="sunMoonMap observatory pc_none"><div class="Modal"><div class="tit">{groups}</div></div></div>'
    )


KASMA_PAGE = """
<table class="tb_brd"><tbody><tr>
  <td class="td_location">인천</td>
  <td class="td_subject"><a href="https://kasma.kr/bbs/board.php?bo_table=brd5_2&amp;wr_id=88">별빛누리공원</a></td>
  <td class="td_phone"></td>
  <td class="td_homepage"><a href="https://example.org/">https://example.org/</a></td>
</tr></tbody></table>
<nav class="pg_wrap"><span class="pg"><strong class="pg_current">1</strong>
  <a href="./board.php?bo_table=brd5_2&amp;page=2" class="pg_page pg_end">2</a>
</span></nav>
"""


SCIENCE_PAGE = """
<div class="data_total">조회 결과 총 <strong>1</strong> 건 있습니다.</div>
<table class="museuml"><tbody><tr>
  <td class="subject"><a href="#link" onclick="fnMuseumView('MU0000000017', '양구별마루')"><strong>양구별...</strong></a></td>
  <td>자연사 &gt; 천문/지질</td>
  <td class="tC"><a href="https://example.org/" target="_blank"><img alt="양구별마루 홈페이지" /></a></td>
  <td>강원도 양구군 남면 국토정중앙로 12...</td>
  <td class="tC vi_vod"><a href="#link" onclick="mapPopup('MU0000000017', '양구별마루', '강원도 양구군 남면 국토정중앙로 127', '', '128.0300', '38.0687');">지도</a></td>
  <td class="tC"></td>
</tr></tbody></table>
<div class="pageNavi"><ul><span class="current">1</span></ul></div>
"""


class SourceParsingTests(unittest.TestCase):
    def test_kasi_keeps_all_regions_and_non_observatory_names(self):
        found = parse_kasi(kasi_page())
        self.assertEqual({row["region"] for row in found.values()}, set(KASI_REGIONS))
        self.assertEqual({row["name"] for row in found.values()}, {r + "별학교" for r in KASI_REGIONS})

    def test_kasi_rejects_partial_region(self):
        page = kasi_page().replace("서울<em>(1)", "서울<em>(2)")
        with self.assertRaises(ValueError):
            parse_kasi(page)

    def test_kasma_row_identity_survives_name_change(self):
        old, last_page = parse_kasma(KASMA_PAGE, 1)
        new, _ = parse_kasma(KASMA_PAGE.replace("별빛누리공원", "달빛누리공원"), 1)
        self.assertEqual(last_page, 2)
        self.assertEqual(len(old), 1)
        self.assertEqual(old.keys(), new.keys())
        self.assertEqual(next(iter(new.values()))["name"], "달빛누리공원")

    def test_kasma_rejects_page_one_repeated_for_page_two(self):
        with self.assertRaises(ValueError):
            parse_kasma(KASMA_PAGE, 2)

    def test_science_uses_full_name_and_address_from_map_details(self):
        rows, total = parse_science(SCIENCE_PAGE, 1)
        self.assertEqual(total, 1)
        self.assertEqual(len(rows), 1)
        record = next(iter(rows.values()))
        self.assertEqual(record["name"], "양구별마루")
        self.assertEqual(record["address"], "강원도 양구군 남면 국토정중앙로 127")
        self.assertEqual((record["latitude"], record["longitude"]), (38.0687, 128.03))

    def test_science_keeps_facility_when_coordinates_are_unavailable_or_invalid(self):
        for coordinates in ["''", "'', '128.0300', ''", "'', '128.0300', 'bad'",
                            "'', '38.0687', '128.0300'", "'', '0', '0'", "'', '127', '40'"]:
            with self.subTest(coordinates=coordinates):
                page = SCIENCE_PAGE.replace("'', '128.0300', '38.0687'", coordinates)
                rows, total = parse_science(page, 1)
                self.assertEqual(total, 1)
                record = rows["MU0000000017"]
                self.assertEqual(record["name"], "양구별마루")
                self.assertNotIn("latitude", record)
                self.assertNotIn("longitude", record)

    def test_science_rejects_duplicate_id_across_numbered_pages(self):
        first = SCIENCE_PAGE.replace("총 <strong>1", "총 <strong>2")
        second = first.replace('class="current">1', 'class="current">2')
        with patch("sources.download", side_effect=["", first, second]):
            with self.assertRaises(ValueError):
                collect("science")


if __name__ == "__main__":
    unittest.main()
