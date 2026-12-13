; Temporary INIT segment. The main program replaces this code and packed data.
; Decode to $40000..$4ffff through MEMAC-A, mirroring the last 4K in CPU
; RAM so overlapping references work even across VBXE bank boundaries.
        org $2000
.proc panel_init
        lda VBXE_VCTL
        cmp #$10
        beq ?found
        lda $D740
        cmp #$10
        beq ?d7
        rts
?d7     lda #$d7
        sta ?memac+2
        sta ?bank+2
        sta ?nextbank+2
        sta ?off+2
        sta ?reset+2
?found  lda #$90+MC_CPU
?memac  sta VBXE_MEMAC_CTRL
        lda #BANK_EN+$40
?bank   sta VBXE_BANK_SEL
        sta ?page
        ldx #0
?token  jsr ?read
        beq ?done
        bmi ?copy
        tay
?raw    jsr ?read
        jsr ?emit
        dey
        bne ?raw
        beq ?token
?copy   pha
        and #15
        ora #$80
        sta ?ref+2
        jsr ?read
        sta ?ref+1
        pla
        and #$70
        lsr
        lsr
        lsr
        lsr
        cmp #7
        bne ?short
        jsr ?read
        clc
        adc #7
?short  clc
        adc #3
        tay
?ref    lda $8000
        jsr ?emit
        inc ?ref+1
        bne ?dec
        inc ?ref+2
        lda ?ref+2
        and #$8f
        sta ?ref+2
?dec    dey
        bne ?ref
        beq ?token
?done   lda #0
?off    sta VBXE_BANK_SEL
?reset  sta VBXE_MEMAC_CTRL
        rts
?read   lda panel_stream
        inc ?read+1
        bne ?flags
        inc ?read+2
?flags  ora #0
        rts
?emit   sta $8000,x
?video  sta MEMW,x
        inx
        bne ?return
        inc ?emit+2
        inc ?video+2
        lda ?emit+2
        cmp #$90
        bne ?return
        lda #$80
        sta ?emit+2
        lda #$90
        sta ?video+2
        inc ?page
        lda ?page
?nextbank sta VBXE_BANK_SEL
?return rts
?page   dta 0
.endp
        org $3000
panel_stream
        ins 'atari/console.lz'
        ini panel_init
