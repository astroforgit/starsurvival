; X = scene number. Decode 128 packed bytes at a time through the single
; 4K CPU window. Present the finished picture in one blit to avoid tearing.
.proc draw_scene
        stx scene
        jsr wait_blit
        ldx scene
        lda banks,x
        ora #BANK_EN
        sta source
        lda #BANK_EN+$50
        sta target
        lda #$90
        sta read+2
        sta write+2
        lda #0
        sta read+1
        lda #250
        sta pages
?block  lda source
srcbank sta VBXE_BANK_SEL
        ldx #0
        ldy #0
read    lda MEMW,x
        pha
        lsr
        lsr
        lsr
        lsr
        ora #32
        sta buffer,y
        iny
        pla
        and #15
        ora #32
        sta buffer,y
        iny
        inx
        cpx #128
        bne read
        lda target
dstbank sta VBXE_BANK_SEL
?copy   lda buffer,y
write   sta MEMW,y
        iny
        bne ?copy
        lda read+1
        eor #$80
        sta read+1
        bne ?dest
        inc read+2
        lda read+2
        cmp #$a0
        bne ?dest
        lda #$90
        sta read+2
        inc source
?dest   inc write+2
        lda write+2
        cmp #$a0
        bne ?more
        lda #$90
        sta write+2
        inc target
?more   dec pages
        bne ?block
        lda #0
off     sta VBXE_BANK_SEL
        lda #0
        ldy #200
        jmp present_band
scene   dta 0
source  dta 0
target  dta 0
pages   dta 0
banks   dta $10,$18,$20,$28,$30,$60,$68
buffer  :256 dta 0
.endp
