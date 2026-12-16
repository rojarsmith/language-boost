"""Run from the Peakline folder with python -m unittest discover -s tests."""
import unittest

import numpy as np

import pronunciation as p


class AcousticTests(unittest.TestCase):
    def test_repetition_and_omission(self):
        self.assertEqual(p.edits(['i','i','work','here'],['i','work','there']),
                         [(0,None),(1,0),(2,1),(3,2)])
        self.assertEqual(p.edits(['one'],['one','more']), [(0,0),(None,1)])

    def test_pitch_octave_and_silence(self):
        self.assertEqual(len(p.pitch(np.zeros(p.SR))[1]),0)
        def tone(hz):
            return np.sin(2*np.pi*hz*np.arange(p.SR)/p.SR).astype('float32')
        low=np.median(p.pitch(tone(110))[1])
        high=np.median(p.pitch(tone(220))[1])
        self.assertAlmostEqual(high-low,12,delta=.25)

    def test_acoustic_distance(self):
        frames=np.eye(6)
        self.assertEqual(p.distance(frames,np.repeat(frames,2,axis=0)),0)
        self.assertGreater(p.distance(frames,frames[::-1]),.5)


if __name__ == '__main__':
    unittest.main()
