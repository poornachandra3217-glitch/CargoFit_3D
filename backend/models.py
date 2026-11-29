from decimal import Decimal
from math import prod
from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Identifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80, pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]*$")]
Dimension = Annotated[Decimal, Field(gt=0, le=100, decimal_places=3)]
Weight = Annotated[Decimal, Field(gt=0, le=1000000, decimal_places=3)]


class Box(BaseModel):
    id: Identifier
    name: Name
    length_m: Dimension
    width_m: Dimension
    height_m: Dimension

    @property
    def size(self):
        return tuple(int(value * 1000) for value in (self.length_m, self.width_m, self.height_m))

    @property
    def volume(self):
        return prod(self.size)


class Truck(Box):
    payload_kg: Weight

    @property
    def payload(self):
        return int(self.payload_kg * 1000)


class Cargo(Box):
    weight_kg: Weight
    profit_inr: Annotated[Decimal, Field(ge=0, le=10000000, decimal_places=2)]
    rotation: bool = True
    stackable: bool = True

    @property
    def weight(self):
        return int(self.weight_kg * 1000)

    @property
    def profit(self):
        return int(self.profit_inr * 100)
