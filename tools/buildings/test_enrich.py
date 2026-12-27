"""Small offline tests for the floor assignment rules and modeled sites."""
import unittest

from shapely.geometry import Point, box, shape

from enrich import assign_floors, new_towers


class FloorAssignment(unittest.TestCase):
    def test_partial_labels_keep_the_published_mix(self):
        named = {"name": "가상아파트 103동"}
        south, north = {}, {}
        assign_floors([(Point(0, 0), named), (Point(0, 2), north), (Point(0, 1), south)],
                      {"101": 12, "102": 15, "103": 20}, 1)
        self.assertEqual((named["num_floors"], named["floor_source"]), (20, "reb-tower"))
        self.assertEqual([south["num_floors"], north["num_floors"]], [12, 15])
        self.assertEqual(south["floor_source"], "reb-complex-estimate")

    def test_uniform_height_allows_split_footprints(self):
        members = [(Point(i, 0), {}) for i in range(3)]
        assign_floors(members, {"101": 14, "102": 14}, 1)
        for _, props in members:
            self.assertEqual(props, {"num_floors": 14, "floor_source": "reb-uniform"})

    def test_conflicts_require_review(self):
        levels = {"101": 15, "102": 16}
        named = (Point(0, 0), {"name": "101"})
        with self.assertRaises(ValueError):
            assign_floors([named], levels, 1)
        with self.assertRaises(ValueError):
            assign_floors([named, (Point(1, 1), {"name": "101동"})], levels, 1)

    def test_modeled_towers_must_fit_the_site(self):
        site = box(126.95, 35.04, 126.951, 35.041)
        tower, = new_towers(site, "가상아파트", [(0, 0, 15)], {"101": 10})
        self.assertTrue(tower["properties"]["modeled_footprint"])
        self.assertTrue(site.contains(shape(tower["geometry"])))
        with self.assertRaises(ValueError):
            list(new_towers(site, "가상아파트", [(60, 0, 15)], {"101": 10}))
