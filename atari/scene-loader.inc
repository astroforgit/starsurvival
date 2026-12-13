; Each INIT copies one 32000-byte stage into eight consecutive 4K banks.
; Loader and stage both disappear when the main XEX segments arrive.
        org $8d00
scene_banks dta $10,$18,$20,$28,$30,$60,$68,$70
.proc scene_init
        lda VBXE_VCTL
        cmp #$10
        beq ?found
        lda $d740
        cmp #$10
        beq ?d7
        rts
?d7     lda #$d7
        sta ?memac+2
        sta ?bank+2
        sta ?off+2
        sta ?reset+2
?found  lda #$90+MC_CPU
?memac  sta VBXE_MEMAC_CTRL
        ldx ?index
        inc ?index
        cpx #7
        bne ?scene
        lda #$4c                ; final 320x48 menu stage is 60 pages
        sta ?limit+1
?scene  lda scene_banks,x
        ora #BANK_EN
        sta ?page
        lda #$10
        sta ?read+2
        ldx #0
?next   lda ?page
?bank   sta VBXE_BANK_SEL
        inc ?page
        lda #$90
        sta ?write+2
?read   lda $1000,x
?write  sta MEMW,x
        inx
        bne ?read
        inc ?read+2
        lda ?read+2
?limit  cmp #$8d
        beq ?done
        inc ?write+2
        lda ?write+2
        cmp #$a0
        bne ?read
        beq ?next
?done   lda #0
?off    sta VBXE_BANK_SEL
?reset  sta VBXE_MEMAC_CTRL
        rts
?index  dta 0
?page   dta 0
.endp

        org $1000
        ins 'atari/scenes/title.4bpp'
        ini scene_init
        org $1000
        ins 'atari/scenes/repair.4bpp'
        ini scene_init
        org $1000
        ins 'atari/scenes/shower.4bpp'
        ini scene_init
        org $1000
        ins 'atari/scenes/success.4bpp'
        ini scene_init
        org $1000
        ins 'atari/scenes/power.4bpp'
        ini scene_init
        org $1000
        ins 'atari/scenes/oxygen.4bpp'
        ini scene_init
        org $1000
        ins 'atari/scenes/processing.4bpp'
        ini scene_init
        org $1000
        ins 'atari/menu.raw'
        ini scene_init
