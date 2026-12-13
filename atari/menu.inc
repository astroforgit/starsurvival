.proc draw_title_screen
        ldx #0
        jsr draw_scene
        lda #7
        sta panel_source
        lda #0
        sta calc_x
        sta calc_x+1
        sta bl_src
        sta bl_src+1
        lda #152
        sta calc_y
        jsr calc_addr
        jsr set_dst_calc
        lda #<320
        sta fr_w
        sta bl_ssy
        lda #>320
        sta fr_w+1
        sta bl_ssy+1
        lda #48
        sta fr_h
        jsr panel_copy
        lda #4
        sta panel_source
        jsr draw_title_difficulty
        jmp draw_title_audio
.endp

.proc draw_title_difficulty
        lda #33
        ldx #183
        ldy #70
        jsr clear_hud
        lda #33
        ldx difficulty
        jmp menu_value
.endp
.proc draw_title_audio
        lda #136
        ldx #183
        ldy #68
        jsr clear_hud
        lda #136
        ldx audio_mode
        inx
        inx
        inx
        jmp menu_value
.endp
.proc menu_value
        sta text_x
        lda #0
        sta text_x+1
        lda #183
        sta text_y
        lda #7
        sta text_pitch
        lda strings_lo,x
        pha
        lda strings_hi,x
        tax
        pla
        ldy #C_VALUE
        jsr text_at
        lda #8
        sta text_pitch
        rts
strings_lo dta <normal,<easy,<veasy,<full,<effects,<mute
strings_hi dta >normal,>easy,>veasy,>full,>effects,>mute
normal  dta c'NORMAL',0
easy    dta c'EASY',0
veasy   dta c'VERY EASY',0
full    dta c'MUSIC+FX',0
effects dta c'FX ONLY',0
mute    dta c'SILENT',0
.endp

; Three live POKEY voice meters in the top rail.
.proc title_meters
        ldx #2
?voice  stx index
        lda positions,x
        sta calc_x
        lda #0
        sta calc_x+1
        sta fr_w+1
        lda #10
        sta fr_w
        lda #161
        sta calc_y
        lda #5
        sta fr_h
        lda #88
        sta fr_col
        jsr fill_rect
        ldx index
        lda audio_tick.levels,x
        and #15
        beq ?next
        sta fr_h
        lda #166
        sec
        sbc fr_h
        sta calc_y
        lda #138
        sta fr_col
        jsr fill_rect
?next   ldx index
        dex
        bpl ?voice
        rts
positions dta 194,208,222
index   dta 0
.endp
