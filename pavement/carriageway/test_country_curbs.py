"""Unit checks using the same GAME and SOURCE as the carriageway tools."""
import unittest
from unittest.mock import patch
import numpy as np
import shapely as sh

import country_curbs as cc
import curb_audit as audit
from curb_inventory import match_side, read_codes
from curb_strips import retire


class CurbTests(unittest.TestCase):
    def test_reversed_arc(self):
        road = ['a', 1, [0, 0, 16, 0]]
        for backward in (False, True):
            pts = [(0, 0), (16, 0)]
            if backward:
                pts.reverse()
            tree = sh.STRtree([sh.LineString(pts)])
            self.assertEqual(match_side(road, tree, ['a'], [1], 1), backward)

    def test_route_guard(self):
        with self.assertRaises(ValueError):
            read_codes([['', 1, [0, 0, 1, 0]]])

    def test_station_coverage(self):
        codes = read_codes(cc.roads)
        j, _, _, weight = audit.sections(codes)
        self.assertAlmostEqual(weight.sum(), cc.L[codes[cc.R] >= 0].sum(), places=6)
        self.assertTrue(np.all((weight > 0) & (weight <= .5)))

    def test_both_windings(self):
        for side in (-1, 1):
            p = np.array([[[[0., 0.], [0., .19*side]], [[1., 0.], [1., .19*side]]]])
            with patch.object(cc, 'height', return_value=np.zeros((1, 2, 2))):
                block = cc.blocks(p, np.array([[0., 1.]]), side)
            self.assertTrue((block[1, :, :, :, 0] == -14).all())
            a, b, c = block[0, 0, 2:4].transpose(1, 0, 2)
            self.assertTrue((np.cross(b-a, c-a)[:, 1] > 0).all())
            self.assertAlmostEqual(block[0, 0, :, :, 1].max(), .065, places=5)

    def test_ends_at_grade_and_disconnected_runs(self):
        p = np.array([[[[x, 0.], [x, .19]], [[x+1., 0.], [x+1., .19]]]
                      for x in [*range(10), 20, 21]])
        _, taper = cc.ramps(np.zeros(len(p), int), p, np.ones(len(p), bool))
        self.assertEqual(len(taper), 10)
        self.assertEqual(taper[0, 0], 0.)
        self.assertEqual(taper[-1, 1], 0.)
        np.testing.assert_allclose(taper[:-1, 1], taper[1:, 0])
        self.assertEqual(taper[5, 0], 1.)
        self.assertTrue(np.all(np.diff(taper[:5, 0]) >= 0))

    def test_opposite_side_at_return_tapers_before_emitted_stone(self):
        p = np.array([[[[x, 0.], [x, .19]], [[x+1., 0.], [x+1., .19]]]
                      for x in range(11)])
        footprint = sh.polygons(p.reshape(-1, 4, 2)[:, [0, 2, 3, 1]])
        previous = sh.STRtree([sh.box(5.1, .05, 5.9, .24)])
        good = np.ones(len(p), bool)
        j = np.zeros(len(p), int)
        ids, taper = cc.fit_runs(j, p, footprint, good, previous)
        np.testing.assert_array_equal(ids, [0, 1, 2, 3, 4, 6, 7, 8, 9, 10])
        self.assertEqual(taper[4, 1], 0.)
        self.assertEqual(taper[5, 0], 0.)
        self.assertFalse(cc.near(previous, footprint[ids], 0.).any())
        full, _ = cc.fit_runs(j, p, footprint, good, sh.STRtree([]))
        np.testing.assert_array_equal(full, np.arange(len(p)))

    def test_triangle_above_grade_only_at_far_end(self):
        t = np.array([[[-1., 0.], [1., 0.], [-1., .2]]])
        edge = np.array([[0., 0.]])
        n = np.array([[0., 1.]])
        with patch.object(audit, 'height', return_value=np.zeros(1)):
            self.assertFalse(audit.raised(t, n, edge, np.array([[0., .04, 0.]])).size)
            self.assertEqual(audit.raised(t, n, edge, np.full((1, 3), .05)).size, 1)

    def test_do_not_retire_unknown_or_protected_paint(self):
        q = cc.A[0]+cc.V[0]*.5+cc.N[0]*cc.H[0].mean()
        tri = np.array([[q, q+[.01, 0], q+[0, .01]]])
        fixed = np.zeros(len(cc.roads), bool)
        codes = np.zeros(len(cc.roads), int)
        self.assertTrue(retire(tri, codes, sh.STRtree([]), fixed)[0])
        self.assertFalse(retire(tri, codes-1, sh.STRtree([]), fixed)[0])
        self.assertFalse(retire(tri, codes, sh.STRtree([sh.Point(q).buffer(2)]), fixed)[0])


if __name__ == '__main__':
    unittest.main()
