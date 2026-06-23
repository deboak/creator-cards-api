root {
  slug string<trim|lengthBetween:5,50>
  access_code? string<trim|length:6>
}
