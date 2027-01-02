"""Which stretch of which recording is which blow. (library, clip, from, blow, to, kind) in seconds; for the CMU recordings (source 'cmu'): trial and frames at 120 a second."""
C, D, H = 'Sword_Regular_Combo', 'Sword_Dash', 'Sword_Heavy_Combo'
CUTS = dict(
    sw1=('UAL2', C, .04, .24, .60), sw2=('UAL2', C, .52, .72, 1.12), sw3=('UAL2', C, 1.16, 1.56, 2.25), swH=('UAL2', H, 2.12, 2.62, 3.45), spin=('UAL2', H, .80, 1.20, 2.06), dash=('UAL2', D, .05, .34, 1.25), chop=('UAL1', 'Sword_Attack', .04, .42, 1.10),
    hook2=('UAL2', 'Melee_Hook', 0, .25, .46), bash=('UAL2', 'Shield_Dash', .01, .14, .85), bash2=('UAL2', 'Shield_OneShot', .05, .28, .72), blocked=('UAL2', 'Sword_Block', 0, None, 1.2), stand=('UAL1', 'Sword_Idle', 0, None, 1.66, 'loop'), shieldI=('UAL2', 'Idle_Shield_Loop', 0, None, 2.49, 'loop'),
    flung=('UAL2', 'Hit_Knockback', 0, .12, .82, 'floor'), dies=('UAL1', 'Death01', .25, None, 2.0, 'floor'), hurtC=('UAL1', 'Hit_Chest', 0, None, .32), hurtH=('UAL1', 'Hit_Head', 0, None, .42), reload=('UAL1', 'Pistol_Reload', 0, None, 1.66), kneel=('UAL1', 'Fixing_Kneeling', 1.2, None, 3.6), roll2=('UAL1', 'Roll', 0, None, 1.3),
    over=('cmu', '79_01', 276, 343, 430), thrust=('cmu', '02_07', 1260, 1320, 1420), back=('cmu', '02_07', 1780, 1870, 1960), cutR=('cmu', '02_08', 470, 525, 620), lunge=('cmu', '02_08', 1060, 1145, 1270), saw=('cmu', '02_07', 2140, 2190, 2240, dict(keep=False)),
    # bare hands and acrobatics: jump kicks, a kick in full turn, the two karate kicks, a knee, somersaults
    fly=('cmu', '90_05', 218, 282, 342, dict(aim='LeftFoot')), jumpK=('cmu', '75_16', 202, 243, 276, dict(aim='RightFoot')), flutter=('cmu', '88_06', 30, 70, 122, dict(aim='RightFoot')), whirl=('cmu', '87_01', 176, 240, 316, dict(aim='RightFoot')),
    high=('cmu', '135_07', 82, 119, 168, dict(aim='RightFoot')), side=('cmu', '135_11', 310, 350, 392, dict(aim='RightFoot')), knee=('cmu', '86_06', 6726, 6772, 6830, dict(aim='RightLeg')), front=('cmu', '141_14', 334, 360, 390, dict(aim='LeftFoot')),
    flipB=('cmu', '87_03', 112, 178, 206), flipS=('cmu', '90_08', 184, 236, 256), toss=('UAL2', 'OverhandThrow', 0, .40, 1.3))
