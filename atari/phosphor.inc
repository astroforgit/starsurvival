; Dedicated VBXE slots 192..239 = hull, 240..247 = lettering,
; 248..250 = exhaust. Keep a separate clock so this never consumes game RNG.
.proc tick_phosphor
        inc divider
        lda divider
        and #3
        beq ?tick
        rts
?tick   inc clock
        lda clock
        and #31
        sta band
        ; Each step changes just the leading edge and its fading trail.
        ldy #0
?strip  lda band
        cmp #24
        bcs ?skip
        asl
        clc
        adc #192
        pha
        lda #<hull
        clc
        adc offsets,y
        sta srcp
        lda #>hull
        adc #0
        sta srcp+1
        sty save_y
        pla
        ldx #2
        jsr panel_palette.sel
        ldy save_y
?skip   dec band
        iny
        cpy #5
        bne ?strip

        ; A quick bright pulse and a slower return to idle.
        lda clock
        and #15
        tax
        lda plume,x
        clc
        adc #<exhaust
        sta srcp
        lda #>exhaust
        adc #0
        sta srcp+1
        lda #248
        ldx #3
        jsr panel_palette.sel

        ; Intermittent dropouts with a brief overshoot on recovery.
        ldx next
        lda clock
        cmp triggers,x
        bne ?continue
        lda letters,x
        sta slot
        inx
        txa
        and #7
        sta next
        lda #5
        sta steps
?continue ldx steps
        beq ?done
        dec steps
        lda levels,x
        clc
        adc #<ramp
        sta srcp
        lda #>ramp
        adc #0
        sta srcp+1
        lda slot
        ldx #1
        jmp panel_palette.sel
?done   rts

divider dta 0
clock   dta 0
band    dta 0
save_y  dta 0
steps   dta 0
slot    dta 0
next    dta 0
triggers dta 7,26,43,71,109,133,182,214
letters dta 241,244,242,246,240,245,243,247
ramp = panel_rgb+20*3
levels  dta 0,168,222,21,132,0
offsets dta 0,6,12,18,24
hull    dta 128,241,140,218,255,214
        dta 87,202,108,159,255,167
        dta 62,157,83,114,221,128
        dta 44,117,63,93,198,112
        dta 36,95,53,80,181,102
plume   dta 0,18,27,18,18,9,9,0,9,0,0,9,0,0,0,0
exhaust dta 108,208,123,54,134,74,24,72,39
        dta 109,213,122,57,139,73,25,76,41
        dta 147,246,151,73,180,94,34,101,49
        dta 204,255,199,109,219,124,45,138,67
.endp
