"""Tests for ets.py. Run: python3 -m unittest test_ets.py"""

import unittest
from datetime import datetime, timezone

import ets

UTC = timezone.utc
POST_DATE = datetime(2024, 3, 10, tzinfo=UTC)  # "Quit Screwing with Time" publish date


class Ladder(unittest.TestCase):
    def test_unit_sizes(self):
        self.assertEqual(ets.CYCLET, 60 * 3600)
        self.assertEqual(ets.CYCLET / 86400, 2.5)
        self.assertEqual(ets.TEMPORA / 86400, 150)
        self.assertEqual(ets.GENERATION / 86400, 9000)

    def test_division_table(self):
        # Tempora_Division_Table_with_Days.csv: divisor -> days
        table = {1: 150, 2: 75, 3: 50, 4: 37.5, 5: 30, 6: 25, 10: 15,
                 12: 12.5, 15: 10, 20: 7.5, 30: 5, 60: 2.5}
        for div, days in table.items():
            self.assertEqual(ets.TEMPORA / div / 86400, days)


class RoundTrip(unittest.TestCase):
    def test_format_parse(self):
        for s in [0, 1, 59, 60, 3599, 3600, ets.CYCLET, ets.GENERATION * 61 + 7, -1, -ets.TEMPORA]:
            self.assertEqual(ets.parse_ets(ets.format_ets(s)), s)

    def test_padding_and_growth(self):
        self.assertEqual(ets.format_ets(0), "00:00:00:00:00")
        self.assertEqual(ets.format_ets(ets.GENERATION), "01:00:00:00:00:00")

    def test_negative(self):
        self.assertEqual(ets.format_ets(-60), "-00:00:00:01:00")

    def test_rejects_bad_place(self):
        with self.assertRaises(ValueError):
            ets.parse_ets("00:60:00")

    def test_timestamp_round_trip(self):
        dt = datetime(2040, 5, 4, tzinfo=UTC)
        self.assertEqual(ets.from_ets(ets.to_ets(dt)), dt)

    def test_naive_rejected(self):
        with self.assertRaises(ValueError):
            ets.duration(datetime(2024, 1, 1), datetime(2024, 1, 2))


class BlogExamples(unittest.TestCase):
    """Corrected values for the three worked examples in the 2024 post.

    The post measured from its own publish date (2024-03-10, midnight UTC).
    Published values were 02:26:18:00:00, 39:19:12:00:00 and
    10:03:05:12:00:00; all three were off by 6 to 24 hours.
    """

    def test_noon_365_days_out(self):
        end = datetime(2025, 3, 10, 12, tzinfo=UTC)
        self.assertEqual(ets.format_ets(ets.duration(POST_DATE, end)), "02:26:12:00:00")

    def test_star_wars_day_2040(self):
        end = datetime(2040, 5, 4, tzinfo=UTC)
        self.assertEqual(ets.format_ets(ets.duration(POST_DATE, end)), "39:19:36:00:00")

    def test_july_4_1776(self):
        start = datetime(1776, 7, 4, 12, tzinfo=UTC)
        self.assertEqual(ets.format_ets(ets.duration(start, POST_DATE)), "10:03:05:24:00:00")

    def test_unix_epoch_timestamps(self):
        self.assertEqual(ets.to_ets(POST_DATE), "02:11:56:48:00:00")  # 19,792 days
        self.assertEqual(ets.to_ets(datetime(2040, 5, 4, tzinfo=UTC)), "02:51:16:24:00:00")


if __name__ == "__main__":
    unittest.main()
