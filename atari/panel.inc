; Scenery occupies the first 64000 bytes at $40000. The same coordinates
; address live VRAM in bank 0. Only restore the band being redrawn.
; Assemble each update on a second surface, then present just its scanlines.
panel_target dta 0
panel_source dta 4
.proc begin_panel
        lda #5
        sta panel_target
        rts
.endp

.proc present_band
        pha
        lda #0
        sta panel_target
        lda #5
        sta panel_source
        pla
        jsr panel_band
        lda #4
        sta panel_source
        rts
.endp

.proc draw_screen
        jsr begin_panel
        lda #0
        ldy #200
        jsr panel_band
        jsr paint_rows
        jsr draw_progress
        jsr paint_event
        lda #0
        ldy #200
        jmp present_band
.endp

.proc draw_event_panel
        jsr begin_panel
        jsr paint_event
        lda #137
        ldy #32
        jmp present_band
.endp

.proc panel_band             ; A=first line, Y=line count
        sta calc_y
        sty fr_h
        lda #0
        sta calc_x
        sta calc_x+1
        lda #<320
        sta fr_w
        lda #>320
        sta fr_w+1
        jmp panel_restore
.endp

.proc panel_restore
        jsr calc_addr
        jsr set_dst_calc
        lda calc_out
        sta bl_src
        lda calc_out+1
        sta bl_src+1
        lda #<320
        sta bl_ssy
        lda #>320
        sta bl_ssy+1
        jmp panel_copy
.endp

.proc panel_copy
        lda panel_source
        sta bl_src+2
        lda #1
        sta bl_ssx
        lda fr_w
        sec
        sbc #1
        sta bl_w
        lda fr_w+1
        sbc #0
        sta bl_w+1
        lda fr_h
        sec
        sbc #1
        sta bl_h
        lda #255
        sta bl_and
        lda #0
        sta bl_xor
        sta bl_mode
        jmp do_blit
.endp

; One blit restores the unlit rail. A second copies the appropriate length
; from a six-line shaded strip at $4fc00 (hollow, hatched, solid).
.proc draw_system_status
        stx gauge_idx
        lda row_y_tab,x
        sta calc_y
        lda health,x
        jmp gauge
.endp

.proc draw_radioactive_row
        lda #63
        sta calc_y
        lda #7
        sta gauge_idx
        lda radioactive
.endp
.proc gauge
        sta ?value
        lda calc_y
        clc
        adc #4
        sta calc_y
        lda #105
        sta calc_x
        lda #0
        sta calc_x+1
        sta fr_w+1
        lda #50
        sta fr_w
        lda #6
        sta fr_h
        jsr panel_restore
        lda ?value
        beq ?done
        asl
        asl
        clc
        adc ?value
        sta fr_w
        ldx #0
        lda gauge_idx
        cmp #7
        beq ?copy
        lda ?value
        cmp #4
        bcc ?copy
        inx
        cmp #8
        bcc ?copy
        inx
?copy   lda ?lo,x
        sta bl_src
        lda ?hi,x
        sta bl_src+1
        lda #50
        sta bl_ssy
        lda #0
        sta bl_ssy+1
        jsr panel_copy
?done   ldx gauge_idx
        rts
?value  dta 0
?lo     dta $00,$2c,$58
?hi     dta $fc,$fd,$fe
.endp
gauge_idx dta 0

; Illuminated mission bus. Brightness indicates the current operation state.
.proc draw_mission
        ldx #3
?again  stx ?index
        lda ?pos,x
        sta calc_x
        lda ?high,x
        sta calc_x+1
        lda #187
        sta calc_y
        lda #39
        sta fr_w
        lda #0
        sta fr_w+1
        lda #3
        sta fr_h
        ldy ?order,x
        lda #C_ONLINE
        ldx special_done,y
        bne ?paint
        lda #C_DEGRADE
        ldx special_sec,y
        bne ?paint
        lda #C_COOLDOWN
        ldx special_available,y
        bne ?paint
        lda #81
?paint  sta fr_col
        jsr fill_rect
        lda fr_col
        cmp #81
        beq ?skip
        lda #1
        sta fr_h
        lda #150
        sta fr_col
        jsr fill_rect
?skip
        ldx ?index
        dex
        bpl ?again
        rts
?index  dta 0
?order  dta 6,4,5,3
?pos    dta 111,163,215,11
?high   dta 0,0,0,1
.endp

.proc draw_selection
        ldx selected
        lda row_y_tab,x
        sta calc_y
        lda #5
        sta calc_x
        lda #0
        sta calc_x+1
        sta fr_w+1
        lda #2
        sta fr_w
        lda #13
        sta fr_h
        lda #151
        sta fr_col
        jsr fill_rect
        lda #95
        sta fr_w
        lda #1
        sta fr_h
        jsr fill_rect
        lda calc_y
        clc
        adc #12
        sta calc_y
        lda #134
        sta fr_col
        jmp fill_rect
.endp

.proc draw_rows
        jsr begin_panel
        lda #18
        ldy #118
        jsr panel_band
        jsr paint_rows
        jsr draw_progress
        lda #18
        ldy #118
        jsr present_band
        ; Only the mission lamps change below the scope.
        lda #187
        ldy #3
        jmp present_band
.endp

met_seconds dta 0
met_minutes dta 0
sweep dta 0
s_norm dta c'NORM',0
s_easy dta c'EASY',0
s_veasy dta c'VEZY',0
mode_lo dta <s_norm,<s_easy,<s_veasy
mode_hi dta >s_norm,>s_easy,>s_veasy

.proc tick_meter
        inc met_seconds
        lda met_seconds
        cmp #60
        bcc ?refresh
        lda #0
        sta met_seconds
        inc met_minutes
        lda met_minutes
        cmp #100
        bcc ?refresh
        lda #0
        sta met_minutes
?refresh lda message_timer
        bne ?done
        lda #189
        ldx #66
        ldy #40
        jsr clear_hud
        jmp draw_clock
?done   rts
.endp

.proc draw_meter
        lda #<276
        sta text_x
        lda #>276
        sta text_x+1
        lda #66
        sta text_y
        ldy difficulty
        lda mode_lo,y
        ldx mode_hi,y
        ldy #C_COOLDOWN
        jsr text_at
.endp
.proc draw_clock
        lda #189
        sta text_x
        lda #0
        sta text_x+1
        lda #66
        sta text_y
        lda #C_TITLE
        sta text_col
        lda met_minutes
        jsr draw_2digit
        lda #26
        jsr draw_char
        lda met_seconds
        jmp draw_2digit
.endp

; Scanning beam traverses the idle waveform. Restore its previous column
; directly from the immutable surface. Never draw over an incoming event.
.proc tick_scope
        jsr tick_phosphor
        lda event_type
        ora jump_sec
        bne ?done
        lda frame50
        and #3
        bne ?done
        jsr rotate_radar
        jsr ?pos
        jsr panel_restore
        inc sweep
        lda sweep
        cmp #63
        bcc ?advance
        lda #0
        sta sweep
?advance jsr ?pos
        lda #130
        sta fr_col
        jmp fill_rect
?done   rts
?pos    lda sweep
        asl
        clc
        adc #150
        sta calc_x
        lda #0
        adc #0
        sta calc_x+1
        lda #149
        sta calc_y
        lda #2
        sta fr_w
        lda #0
        sta fr_w+1
        lda #17
        sta fr_h
        rts
.endp

; Three vertical indicators on each supply row: Amount, Auto and Speed.
.proc draw_mod_lamps
        ldx #2
?row    stx ?index
        lda row_y_tab,x
        clc
        adc #4
        sta calc_y
        lda #<300
        sta calc_x
        lda #1
        sta calc_x+1
        lda #2
        sta fr_w
        lda #0
        sta fr_w+1
        lda #5
        sta fr_h
        lda bit_tab,x
        sta ?mask
        ldy #0
?slot   lda amount_mask,y       ; amount_mask / auto_mask / speed_mask
        and ?mask
        beq ?next
        lda ?colours,y
        sta fr_col
        jsr fill_rect
?next   lda calc_x
        clc
        adc #3
        sta calc_x
        iny
        cpy #3
        bcc ?slot
        ldx ?index
        dex
        bpl ?row
        rts
?index  dta 0
?mask   dta 0
?colours dta 143,143,143
.endp
