; Orpheus Drift. Deferred VBI keeps the score running through blits and
; typewriter text. Only the VBI owns player state and POKEY output.
FX_REPAIR = 1
FX_DENIED = 2
FX_RADIO  = 3
FX_DIGIT  = 4
FX_SOLVED = 5
FX_JUMP   = 6
FX_WIN    = 7
FX_LOSS   = 8
fx_request dta 0
audio_mode dta 0                ; 0 full, 1 effects only, 2 silent

.proc audio_install
        lda $0224
        sta audio_vbi.chain+1
        lda $0225
        sta audio_vbi.chain+2
        lda #0
        sta $d208               ; independent channels, 64 kHz
        lda #7
        ldx #>audio_vbi
        ldy #<audio_vbi
        jmp $e45c               ; OS SETVBV
.endp

.proc audio_vbi
        jsr audio_tick
chain   jmp $e462
.endp

.proc audio_toggle
        ldx audio_mode
        inx
        cpx #3
        bcc ?store
        ldx #0
?store  stx audio_mode
        lda #$ff
        sta CH
        rts
.endp

.proc audio_tick
        lda audio_mode
        cmp #2
        bne ?enabled
        lda #0
        sta fx_request
        sta playing
        sta $d207
        jmp quiet
?enabled
        lda fx_request
        beq ?music
        tax
        lda #0
        sta fx_request
        sta offset
        lda fx_lo-1,x
        sta effect+1
        lda fx_hi-1,x
        sta effect+2
        stx playing
?music  lda audio_mode
        ora game_mode
        beq ?play
        jsr quiet
        jmp effects
?play   ldx phase
        bne ?voices
        ldy #3
load    lda song,y
        sta notes,y
        dey
        bpl load
        lda load+1
        clc
        adc #4
        sta load+1
        bcc ?voices
        inc load+2
        lda load+2
        cmp #>(song+2048)
        bne ?voices
        lda #>song
        sta load+2
?voices lda notes
        beq ?bass
        sta $d200
        lda bass,x
?bass   sta $d201
        sta levels+0
        lda notes+1
        beq ?pulse
        sta $d202
        lda pulse,x
?pulse  sta $d203
        sta levels+1
        lda notes+2
        beq ?echo
        sta $d204
        lda melody,x
        sta tail
        jmp ?lead
?echo   lda tail
        beq ?lead
        cpx #0
        bne ?lead
        dec tail
        lda tail
?lead   ora #$a0
        sta $d205
        sta levels+2
        lda phase
        clc
        adc #1
        and #7
        sta phase
        lda playing
        bne effects
        lda notes+3
        asl
        asl
        asl
        sta drum_base
        txa
        ora drum_base
        tax
        lda drum_pitch,x
        sta $d206
        lda drum_ctrl,x
        sta $d207
        rts
quiet   lda #0
        sta $d201
        sta levels+0
        sta $d203
        sta levels+1
        sta $d205
        sta levels+2
        sta $d207
        rts

effects lda playing
        beq ?done
        ldx offset
        jsr effect
        beq ?stop
        sta $d206
        inx
        jsr effect
        sta $d207
        inx
        stx offset
?done   rts
?stop   sta playing
        sta $d207
        rts
effect  lda $ffff,x
        rts
levels  dta 0,0,0
phase   dta 0
playing dta 0
offset  dta 0
tail    dta 0
notes   dta 0,0,0,0
drum_base dta 0
bass    dta $a5,$a5,$a4,$a4,$a3,$a3,$a2,$a1
pulse   dta $a3,$a3,$a2,$a2,$a1,$a1,0,0
melody  dta 4,5,5,4,4,3,3,3
drum_pitch
        dta 0,0,0,0,0,0,0,0, 76,126,180,215,240,251,253,254
        dta 22,27,30,35,38,44,52,55, 2,3,3,4,4,4,4,4
drum_ctrl
        dta 0,0,0,0,0,0,0,0, $a7,$a6,$a5,$a4,$a3,$a2,$a1,0
        dta $86,$84,$83,$82,$82,$81,$81,0, $83,$82,$81,0,0,0,0,0
fx_lo   dta <repair,<denied,<radio,<digit,<solved,<jump,<win,<loss
fx_hi   dta >repair,>denied,>radio,>digit,>solved,>jump,>win,>loss
repair  dta 12,$85,92,$a6,76,$a5,60,$a5,45,$a4,45,$a2,0
denied  dta 160,$c5,161,$c4,163,$c3,166,$c2,171,$c1,0
radio   dta 4,$84,13,$82,11,$83,2,$81
        :4 dta 53,$a5
        :3 dta 53,0
        :5 dta 35,$a5
        :3 dta 35,$a2
        dta 0
digit   dta 35,$a5,26,$a5,26,$a3,26,$a1,0
solved  :3 dta 53,$a6
        :3 dta 44,$a6
        :3 dta 35,$a6
        :5 dta 26,$a5
        :4 dta 26,$a2
        dta 0
jump    :48 dta 247-#*5,$a5
        :10 dta 14,$83
        dta 0
win     :7 dta 107,$a6
        :7 dta 89,$a6
        :7 dta 71,$a6
        :7 dta 53,$a6
        :7 dta 35,$a5
        :12 dta 26,$a4
        :9 dta 26,$a2
        dta 0
loss    :45 dta 63+#*4,$a5
        :14 dta 90,$83
        dta 0
        .align $100
song    ins 'atari/orpheus.bin'
.endp
